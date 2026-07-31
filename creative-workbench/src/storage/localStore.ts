import type { HistoryEntry, PersistedState, Platform, TextResult, TextWorkflowKind } from "../domain/types";

export const storageKey = "creative-workbench:v1";

type SaveResult = { ok: true } | { ok: false; message: string };
type DeleteResult = SaveResult & { snapshot?: HistoryEntry };

const textWorkflowKinds = ["image-prompt", "video-script", "copy-rewrite"] as const;
const platforms = ["jimeng", "chatgpt", "midjourney"] as const;
const resizeModes = ["contain", "cover", "stretch"] as const;
const imageFormats = ["image/jpeg", "image/png", "image/webp"] as const;

export const emptyState = (): PersistedState => ({
  version: 1,
  history: [],
  drafts: {},
});

function isPersistedState(value: unknown): value is PersistedState {
  if (!value || typeof value !== "object") return false;

  const state = value as Partial<PersistedState>;
  return (
    state.version === 1 &&
    Array.isArray(state.history) &&
    state.history.every(isHistoryEntry) &&
    !!state.drafts &&
    typeof state.drafts === "object" &&
    !Array.isArray(state.drafts) &&
    Object.entries(state.drafts).every(
      ([kind, draft]) => isTextWorkflowKind(kind) && isStringRecord(draft),
    )
  );
}

function isHistoryEntry(value: unknown): value is HistoryEntry {
  if (!value || typeof value !== "object") return false;

  const entry = value as Partial<HistoryEntry>;
  return (
    typeof entry.id === "string" &&
    isHistoryKind(entry.kind) &&
    typeof entry.title === "string" &&
    isTimestamp(entry.createdAt) &&
    isTimestamp(entry.updatedAt) &&
    isStringRecord(entry.input) &&
    (entry.result === undefined || isTextResult(entry.result)) &&
    (entry.imageSettings === undefined || isImageSettings(entry.imageSettings))
  );
}

function isTextWorkflowKind(value: unknown): value is TextWorkflowKind {
  return textWorkflowKinds.includes(value as TextWorkflowKind);
}

function isHistoryKind(value: unknown): value is HistoryEntry["kind"] {
  return value === "image-resize" || isTextWorkflowKind(value);
}

function isTextResult(value: unknown): value is TextResult {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;

  const result = value as Partial<TextResult>;
  return (
    typeof result.master === "string" &&
    !!result.variants &&
    typeof result.variants === "object" &&
    !Array.isArray(result.variants) &&
    Object.entries(result.variants).every(
      ([platform, content]) => isPlatform(platform) && typeof content === "string",
    ) &&
    (result.latestPlatform === undefined || (
      isPlatform(result.latestPlatform) &&
      typeof result.variants[result.latestPlatform] === "string"
    ))
  );
}

function isPlatform(value: unknown): value is Platform {
  return platforms.includes(value as Platform);
}

function isImageSettings(value: unknown): value is NonNullable<HistoryEntry["imageSettings"]> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;

  const settings = value as Partial<NonNullable<HistoryEntry["imageSettings"]>>;
  return (
    typeof settings.width === "number" &&
    Number.isFinite(settings.width) &&
    typeof settings.height === "number" &&
    Number.isFinite(settings.height) &&
    resizeModes.includes(settings.mode as (typeof resizeModes)[number]) &&
    imageFormats.includes(settings.format as (typeof imageFormats)[number])
  );
}

function isTimestamp(value: unknown): value is string {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

function isStringRecord(value: unknown): value is Record<string, string> {
  return (
    !!value &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    Object.values(value).every((item) => typeof item === "string")
  );
}

function isUnsafeImageReference(value: string) {
  return /^(blob:|data:image\/)/i.test(value);
}

function removeUnsafeStrings(record: Record<string, string>) {
  return Object.fromEntries(
    Object.entries(record).filter(([, value]) => !isUnsafeImageReference(value)),
  );
}

function sanitizeHistoryEntry(entry: HistoryEntry): HistoryEntry {
  const result = entry.result && !isUnsafeImageReference(entry.result.master)
    ? (() => {
      const variants = removeUnsafeStrings(entry.result.variants);
      const latestPlatform = entry.result.latestPlatform;
      return {
        master: entry.result.master,
        variants,
        ...(latestPlatform && variants[latestPlatform] ? { latestPlatform } : {}),
      };
    })()
    : undefined;

  return {
    id: entry.id,
    kind: entry.kind,
    title: entry.title,
    input: removeUnsafeStrings(entry.input),
    ...(result ? { result } : {}),
    ...(entry.imageSettings ? { imageSettings: entry.imageSettings } : {}),
    createdAt: entry.createdAt,
    updatedAt: entry.updatedAt,
  };
}

function sortHistory(history: HistoryEntry[]) {
  return [...history].sort((left, right) => Date.parse(right.updatedAt) - Date.parse(left.updatedAt));
}

function normalizeState(state: PersistedState): PersistedState {
  const drafts: PersistedState["drafts"] = {};
  for (const kind of textWorkflowKinds) {
    const draft = state.drafts[kind];
    if (draft) drafts[kind] = removeUnsafeStrings(draft);
  }

  return {
    version: 1,
    drafts,
    history: sortHistory(state.history.map(sanitizeHistoryEntry)),
  };
}

export function loadState(): PersistedState {
  try {
    const stored = localStorage.getItem(storageKey);
    if (!stored) return emptyState();

    const state: unknown = JSON.parse(stored);
    return isPersistedState(state) ? normalizeState(state) : emptyState();
  } catch {
    return emptyState();
  }
}

export function saveState(state: PersistedState): SaveResult {
  const normalized = normalizeState(state);

  try {
    localStorage.setItem(storageKey, JSON.stringify(normalized));
    return { ok: true };
  } catch {
    return { ok: false, message: "历史记录无法保存" };
  }
}

export function upsertHistory(entry: HistoryEntry): SaveResult {
  const state = loadState();
  return saveState({
    ...state,
    history: [...state.history.filter((item) => item.id !== entry.id), entry],
  });
}

export function deleteHistory(id: string): DeleteResult {
  const state = loadState();
  const snapshot = state.history.find((entry) => entry.id === id);
  if (!snapshot) return { ok: true };

  const result = saveState({ ...state, history: state.history.filter((entry) => entry.id !== id) });
  return result.ok ? { ...result, snapshot } : result;
}

export function restoreHistory(entry: HistoryEntry): SaveResult {
  return upsertHistory(entry);
}
