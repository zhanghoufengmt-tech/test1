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
