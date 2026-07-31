import { beforeEach, describe, expect, it } from "vitest";
import type { HistoryEntry, PersistedState } from "../domain/types";
import {
  deleteHistory,
  emptyState,
  loadState,
  restoreHistory,
  saveState,
  storageKey,
  upsertHistory,
} from "./localStore";

const entry = (id: string, updatedAt: string): HistoryEntry => ({
  id,
  kind: "image-prompt",
  title: `Entry ${id}`,
  input: { subject: id },
  createdAt: "2026-07-30T00:00:00.000Z",
  updatedAt,
});

beforeEach(() => localStorage.clear());

describe("localStore", () => {
  it("loads an empty state when the store is empty or malformed", () => {
    expect(loadState()).toEqual(emptyState());

    localStorage.setItem(storageKey, "not-json");
    expect(loadState()).toEqual(emptyState());

    localStorage.setItem(storageKey, JSON.stringify({ version: 1, history: [], drafts: [] }));
    expect(loadState()).toEqual(emptyState());

    localStorage.setItem(storageKey, JSON.stringify({ version: 1, history: [], drafts: { "video-script": [] } }));
    expect(loadState()).toEqual(emptyState());
  });

  it("round-trips saved state", () => {
    const state: PersistedState = {
      version: 1,
      history: [entry("one", "2026-07-30T01:00:00.000Z")],
      drafts: { "video-script": { theme: "launch" } },
    };

    expect(saveState(state)).toEqual({ ok: true });
    expect(loadState()).toEqual(state);
  });

  it("accepts legacy text results without latestPlatform and validates a recorded latest platform", () => {
    const legacy = {
      ...entry("legacy", "2026-07-30T01:00:00.000Z"),
      result: { master: "Master", variants: { chatgpt: "ChatGPT" } },
    };
    localStorage.setItem(storageKey, JSON.stringify({ version: 1, history: [legacy], drafts: {} }));

    expect(loadState().history).toEqual([legacy]);

    localStorage.setItem(storageKey, JSON.stringify({
      version: 1,
      history: [{ ...legacy, result: { ...legacy.result, latestPlatform: "jimeng" } }],
      drafts: {},
    }));
    expect(loadState()).toEqual(emptyState());
  });

  it("removes image payload references before saving and when loading", () => {
    const unsafe = {
      ...entry("unsafe", "2026-07-30T01:00:00.000Z"),
      input: { subject: "safe", source: "blob:https://app.test/image" },
      result: {
        master: "safe result",
        variants: { chatgpt: "data:image/png;base64,abc" },
      },
    };

    saveState({ version: 1, history: [unsafe], drafts: {} });

    expect(localStorage.getItem(storageKey)).not.toContain("blob:");
    expect(localStorage.getItem(storageKey)).not.toContain("data:image");
    expect(loadState().history[0]).toEqual({
      ...unsafe,
      input: { subject: "safe" },
      result: { master: "safe result", variants: {} },
    });

    localStorage.setItem(
      storageKey,
      JSON.stringify({
        version: 1,
        history: [{ ...unsafe, input: { image: "data:image/jpeg;base64,abc" }, result: { master: "blob:https://app.test/image", variants: {} } }],
        drafts: {},
      }),
    );
    expect(loadState().history[0]).toEqual({
      id: "unsafe",
      kind: "image-prompt",
      title: "Entry unsafe",
      input: {},
      createdAt: "2026-07-30T00:00:00.000Z",
      updatedAt: "2026-07-30T01:00:00.000Z",
    });
  });

  it("removes image payload references from drafts while preserving safe draft fields", () => {
    saveState({
      version: 1,
      history: [],
      drafts: {
        "image-prompt": {
          subject: "safe subject",
          source: "blob:https://app.test/image",
          preview: "data:image/png;base64,abc",
        },
      },
    });

    expect(localStorage.getItem(storageKey)).not.toContain("blob:");
    expect(localStorage.getItem(storageKey)).not.toContain("data:image");
    expect(loadState().drafts).toEqual({ "image-prompt": { subject: "safe subject" } });
  });

  it("returns empty state for invalid persisted union values", () => {
    const invalidStates = [
      { version: 1, history: [{ ...entry("kind", "2026-07-30T01:00:00.000Z"), kind: "other" }], drafts: {} },
      { version: 1, history: [], drafts: { unexpected: { field: "value" } } },
      {
        version: 1,
        history: [{ ...entry("result", "2026-07-30T01:00:00.000Z"), result: { master: "safe", variants: { other: "value" } } }],
        drafts: {},
      },
      {
        version: 1,
        history: [{ ...entry("resize", "2026-07-30T01:00:00.000Z"), imageSettings: { width: 1, height: 1, mode: "bad", format: "image/png" } }],
        drafts: {},
      },
    ];

    for (const state of invalidStates) {
      localStorage.setItem(storageKey, JSON.stringify(state));
      expect(loadState()).toEqual(emptyState());
    }
  });

  it("sorts by parsed timestamp and rejects malformed timestamps", () => {
    const chronologicallyLater = entry("later", "2026-07-30T00:30:00-03:00");
    const chronologicallyEarlier = entry("earlier", "2026-07-30T04:00:00+02:00");

    saveState({ version: 1, history: [chronologicallyEarlier, chronologicallyLater], drafts: {} });
    expect(loadState().history).toEqual([chronologicallyLater, chronologicallyEarlier]);

    localStorage.setItem(storageKey, JSON.stringify({ version: 1, history: [entry("bad-time", "not-a-date")], drafts: {} }));
    expect(loadState()).toEqual(emptyState());
  });

  it("replaces an entry with the same id and sorts by most recent update", () => {
    upsertHistory(entry("old", "2026-07-30T01:00:00.000Z"));
    upsertHistory(entry("new", "2026-07-30T03:00:00.000Z"));
    const replacement = { ...entry("old", "2026-07-30T04:00:00.000Z"), title: "Updated" };

    expect(upsertHistory(replacement)).toEqual({ ok: true });
    expect(loadState().history).toEqual([replacement, entry("new", "2026-07-30T03:00:00.000Z")]);
  });

  it("deletes an entry and returns a snapshot that can be restored", () => {
    const saved = entry("undo", "2026-07-30T01:00:00.000Z");
    upsertHistory(saved);

    expect(deleteHistory(saved.id)).toEqual({ ok: true, snapshot: saved });
    expect(loadState().history).toEqual([]);
    expect(restoreHistory(saved)).toEqual({ ok: true });
    expect(loadState().history).toEqual([saved]);
  });

  it("returns a save error without throwing when localStorage rejects writes", () => {
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = () => {
      throw new Error("quota exceeded");
    };

    try {
      expect(saveState(emptyState())).toEqual({ ok: false, message: "历史记录无法保存" });
    } finally {
      Storage.prototype.setItem = setItem;
    }
  });
});
