import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { HistoryEntry } from "../domain/types";
import { loadState, saveState } from "../storage/localStore";
import History from "./History";

const imagePrompt: HistoryEntry = {
  id: "image-prompt-entry",
  kind: "image-prompt",
  title: "Summer Launch",
  input: { subject: "Sunset bag", scene: "Beach" },
  result: { master: "Image prompt result", variants: {} },
  createdAt: "2026-07-30T08:00:00.000Z",
  updatedAt: "2026-07-30T08:00:00.000Z",
};

const videoScript: HistoryEntry = {
  id: "video-script-entry",
  kind: "video-script",
  title: "Product video",
  input: { theme: "TeSt campaign", duration: "30 seconds" },
  result: { master: "Video script result", variants: {} },
  createdAt: "2026-07-30T09:00:00.000Z",
  updatedAt: "2026-07-30T09:00:00.000Z",
};

function renderHistory(onReopen = vi.fn()) {
  saveState({ version: 1, history: [imagePrompt, videoScript], drafts: {} });
  render(<History onReopen={onReopen} />);
  return onReopen;
}

describe("History", () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.useRealTimers());

  it("lists saved entries newest first", () => {
    renderHistory();

    expect(screen.getAllByTestId("history-entry").map((entry) => entry.textContent)).toEqual([
      expect.stringContaining("Product video"),
      expect.stringContaining("Summer Launch"),
    ]);
  });

  it("filters entries by workflow", async () => {
    const user = userEvent.setup();
    renderHistory();

    await user.selectOptions(screen.getByLabelText("工作流"), "video-script");

    expect(screen.getByText("Product video")).toBeInTheDocument();
    expect(screen.queryByText("Summer Launch")).not.toBeInTheDocument();
  });

  it("searches titles and inputs without case sensitivity", async () => {
    const user = userEvent.setup();
    renderHistory();

    await user.type(screen.getByLabelText("搜索历史"), "test");

    expect(screen.getByText("Product video")).toBeInTheDocument();
    expect(screen.queryByText("Summer Launch")).not.toBeInTheDocument();
  });

  it("calls onReopen with the selected entry", async () => {
    const user = userEvent.setup();
    const onReopen = renderHistory();

    await user.click(screen.getAllByRole("button", { name: "重新打开" })[0]);

    expect(onReopen).toHaveBeenCalledWith(videoScript);
  });

  it("keeps an entry until deletion is confirmed", async () => {
    const user = userEvent.setup();
    renderHistory();

    await user.click(screen.getAllByRole("button", { name: "删除" })[0]);

    expect(screen.getByRole("dialog", { name: "确认删除" })).toBeInTheDocument();
    expect(screen.getByText("Product video")).toBeInTheDocument();
    expect(loadState().history).toContainEqual(videoScript);

    await user.click(screen.getByRole("button", { name: "确认删除" }));

    expect(screen.queryByText("Product video")).not.toBeInTheDocument();
    expect(loadState().history).not.toContainEqual(videoScript);
  });

  it("restores the exact deleted entry when undo is selected within five seconds", async () => {
    vi.useFakeTimers();
    renderHistory();

    fireEvent.click(screen.getAllByRole("button", { name: "删除" })[0]);
    fireEvent.click(screen.getByRole("button", { name: "确认删除" }));
    fireEvent.click(screen.getByRole("button", { name: "撤销" }));

    expect(loadState().history).toContainEqual(videoScript);
    expect(screen.getByText("Product video")).toBeInTheDocument();

    act(() => vi.advanceTimersByTime(5000));
    expect(screen.queryByRole("button", { name: "撤销" })).not.toBeInTheDocument();
  });

  it("opens deletion in a modal dialog and restores focus to its trigger", async () => {
    const showModal = vi.fn(function (this: HTMLDialogElement) { this.setAttribute("open", ""); });
    Object.defineProperty(HTMLDialogElement.prototype, "showModal", { configurable: true, value: showModal });
    const user = userEvent.setup();
    renderHistory();
    const deleteButton = screen.getAllByRole("button", { name: "删除" })[0];
    deleteButton.focus();

    await user.click(deleteButton);

    expect(showModal).toHaveBeenCalledOnce();
    expect(screen.getByRole("button", { name: "取消" })).toHaveFocus();
    await user.click(screen.getByRole("button", { name: "取消" }));
    expect(deleteButton).toHaveFocus();
  });

  it("copies the latest text variant directly from history and shows temporary feedback", async () => {
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
    saveState({
      version: 1,
      history: [{ ...imagePrompt, result: { master: "Master", variants: { jimeng: "JiMeng", chatgpt: "Latest ChatGPT" } } }],
      drafts: {},
    });
    render(<History onReopen={vi.fn()} />);

    await user.click(screen.getByRole("button", { name: "复制结果" }));

    expect(writeText).toHaveBeenCalledWith("Latest ChatGPT");
    expect(screen.getByRole("status")).toHaveTextContent("已复制");
  });

  it("uses the explicitly latest regenerated platform when copying a history entry", async () => {
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
    saveState({
      version: 1,
      history: [{
        ...imagePrompt,
        result: {
          master: "Master",
          variants: { jimeng: "Newest JiMeng", chatgpt: "Older ChatGPT" },
          latestPlatform: "jimeng",
        },
      }],
      drafts: {},
    });
    render(<History onReopen={vi.fn()} />);

    await user.click(screen.getByRole("button", { name: "复制结果" }));

    expect(writeText).toHaveBeenCalledWith("Newest JiMeng");
  });

  it("dismisses the native dialog on Escape and allows deleting the same entry again", async () => {
    const showModal = vi.fn(function (this: HTMLDialogElement) { this.setAttribute("open", ""); });
    Object.defineProperty(HTMLDialogElement.prototype, "showModal", { configurable: true, value: showModal });
    const user = userEvent.setup();
    renderHistory();
    const deleteButton = screen.getAllByRole("button", { name: "删除" })[0];
    deleteButton.focus();

    await user.click(deleteButton);
    fireEvent(screen.getByRole("dialog", { name: "确认删除" }), new Event("cancel", { cancelable: true }));

    expect(screen.queryByRole("dialog", { name: "确认删除" })).not.toBeInTheDocument();
    expect(deleteButton).toHaveFocus();

    await user.click(deleteButton);
    expect(showModal).toHaveBeenCalledTimes(2);
  });

  it("marks long history content as a wrapping-safe content region", () => {
    renderHistory();

    expect(screen.getAllByTestId("history-entry")[0].querySelector(".history-entry-content")).toBeInTheDocument();
  });
});
