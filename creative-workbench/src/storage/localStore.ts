import type { HistoryEntry, PersistedState } from "../domain/types";

export const storageKey = "creative-workbench:v1";

type SaveResult = { ok: true } | { ok: false; message: string };
type DeleteResult = SaveResult & { snapshot?: HistoryEntry };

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
    Object.values(state.drafts).every(isStringRecord)
  );
}

function isHistoryEntry(value: unknown): value is HistoryEntry {
  if (!value || typeof value !== "object") return false;

  const entry = value as Partial<HistoryEntry>;
  return (
    typeof entry.id === "string" &&
    typeof entry.kind === "string" &&
    typeof entry.title === "string" &&
    typeof entry.createdAt === "string" &&
    typeof entry.updatedAt === "string" &&
    isStringRecord(entry.input)
  );
}

function isStringRecord(value: unknown): value is Record<string, string> {
  return (
    !!value &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    Object.values(value).every((item) => typeof item === "string")
  );
}

function sortHistory(history: HistoryEntry[]) {
  return [...history].sort((left, right) => right.updatedAt.localeCompare(left.updatedAt));
}

export function loadState(): PersistedState {
  try {
    const stored = localStorage.getItem(storageKey);
    if (!stored) return emptyState();

    const state: unknown = JSON.parse(stored);
    return isPersistedState(state)
      ? { ...state, history: sortHistory(state.history) }
      : emptyState();
  } catch {
    return emptyState();
  }
}

export function saveState(state: PersistedState): SaveResult {
  const normalized: PersistedState = { ...state, version: 1, history: sortHistory(state.history) };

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
