import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Settings from "./Settings";

describe("Settings", () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it.each([
    ["success", undefined, "本地历史已清空"],
    ["failure", () => { throw new Error("quota"); }, "历史记录无法保存"],
  ])("clears %s status feedback after the same fixed interval", async (_outcome, setItem, message) => {
    vi.useFakeTimers();
    if (setItem) vi.spyOn(Storage.prototype, "setItem").mockImplementation(setItem);
    render(<Settings />);

    fireEvent.click(screen.getByRole("button", { name: "清空本地历史" }));
    fireEvent.click(screen.getByRole("button", { name: "确认清空" }));

    expect(screen.getByRole("status")).toHaveTextContent(message);
    act(() => vi.advanceTimersByTime(2000));
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("cleans up the feedback timer when unmounted", () => {
    vi.useFakeTimers();
    const clearTimeout = vi.spyOn(window, "clearTimeout");
    const { unmount } = render(<Settings />);

    fireEvent.click(screen.getByRole("button", { name: "清空本地历史" }));
    fireEvent.click(screen.getByRole("button", { name: "确认清空" }));
    unmount();

    expect(clearTimeout).toHaveBeenCalled();
  });
});
