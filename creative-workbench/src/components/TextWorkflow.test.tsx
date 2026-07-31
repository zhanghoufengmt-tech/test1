import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { loadState, storageKey } from "../storage/localStore";
import TextWorkflow from "./TextWorkflow";

describe("TextWorkflow", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.stubGlobal("crypto", { randomUUID: () => "entry-1" });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it.each([
    ["image-prompt", "主体", "场景"],
    ["video-script", "主题", "目标时长"],
    ["copy-rewrite", "原文", "改写方式"],
  ] as const)("shows fields for %s", (kind, firstLabel, secondLabel) => {
    render(<TextWorkflow kind={kind} />);

    expect(screen.getByLabelText(firstLabel)).toBeInTheDocument();
    expect(screen.getByLabelText(secondLabel)).toBeInTheDocument();
  });

  it("shows required-field feedback before creating an image master", async () => {
    const user = userEvent.setup();
    render(<TextWorkflow kind="image-prompt" />);

    await user.click(screen.getByRole("button", { name: "生成通用母版" }));

    expect(screen.getByRole("alert")).toHaveTextContent("请填写主体");
  });

  it("creates a master before converting a platform", async () => {
    const user = userEvent.setup();
    render(<TextWorkflow kind="image-prompt" />);
    await user.type(screen.getByLabelText("主体"), "秋季仿真花");
    await user.type(screen.getByLabelText("场景"), "门店");
    await user.click(screen.getByRole("button", { name: "生成通用母版" }));

    expect(screen.getByRole("heading", { name: "通用母版" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "转换为即梦 / 豆包" }));

    expect(screen.getByRole("heading", { name: "即梦 / 豆包版本" })).toBeInTheDocument();
  });

  it("keeps the master when converting a platform", async () => {
    const user = userEvent.setup();
    render(<TextWorkflow kind="video-script" />);
    await user.type(screen.getByLabelText("主题"), "新品发布");
    await user.type(screen.getByLabelText("目标时长"), "30 秒");
    await user.click(screen.getByRole("button", { name: "生成通用母版" }));
    const master = (screen.getByLabelText("通用母版内容") as HTMLTextAreaElement).value;

    await user.click(screen.getByRole("button", { name: "转换为ChatGPT" }));

    expect((screen.getByLabelText("通用母版内容") as HTMLTextAreaElement).value).toBe(master);
    expect(screen.getByRole("heading", { name: "ChatGPT 版本" })).toBeInTheDocument();
  });

  it("copies a result and shows feedback", async () => {
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
    render(<TextWorkflow kind="copy-rewrite" />);
    await user.type(screen.getByLabelText("原文"), "夏日饮品限时上新");
    await user.selectOptions(screen.getByLabelText("改写方式"), "精简");
    await user.click(screen.getByRole("button", { name: "生成通用母版" }));
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "复制通用母版" }));
      await Promise.resolve();
    });

    expect(writeText).toHaveBeenCalledOnce();
    expect(screen.getByRole("status")).toHaveTextContent("已复制");
  });

  it("persists a draft after field changes", async () => {
    const user = userEvent.setup();
    render(<TextWorkflow kind="copy-rewrite" />);
    await user.type(screen.getByLabelText("原文"), "待改写的原文");

    await waitFor(() => {
      expect(localStorage.getItem(storageKey)).not.toBeNull();
      expect(loadState().drafts["copy-rewrite"]?.original).toBe("待改写的原文");
    }, { timeout: 1000 });
  });

  it("offers the approved rewrite labels and includes the selected label in the master", async () => {
    const user = userEvent.setup();
    render(<TextWorkflow kind="copy-rewrite" />);

    const mode = screen.getByLabelText("改写方式");
    expect(Array.from(mode.querySelectorAll("option")).slice(1).map((option) => option.textContent)).toEqual([
      "精简", "专业", "口语化", "营销化",
    ]);
    await user.type(screen.getByLabelText("原文"), "新品咖啡豆上市");
    await user.selectOptions(mode, "营销化");
    await user.click(screen.getByRole("button", { name: "生成通用母版" }));

    expect((screen.getByLabelText("通用母版内容") as HTMLTextAreaElement).value).toContain("改写方式：营销化");
  });

  it("marks every missing required field and reports them together", async () => {
    const user = userEvent.setup();
    render(<TextWorkflow kind="image-prompt" />);

    const subject = screen.getByLabelText("主体");
    const scene = screen.getByLabelText("场景");
    expect(subject).toBeRequired();
    expect(scene).toBeRequired();
    await user.click(screen.getByRole("button", { name: "生成通用母版" }));

    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("主体");
    expect(alert).toHaveTextContent("场景");
    expect(subject).toHaveAttribute("aria-invalid", "true");
    expect(scene).toHaveAttribute("aria-invalid", "true");
    expect(subject).toHaveAccessibleDescription(alert.textContent!);
    expect(scene).toHaveAccessibleDescription(alert.textContent!);
  });

  it("keeps a generated master visible when history persistence fails", async () => {
    const user = userEvent.setup();
    render(<TextWorkflow kind="image-prompt" />);
    await user.type(screen.getByLabelText("主体"), "秋季仿真花");
    await user.type(screen.getByLabelText("场景"), "门廊");
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("quota"); });

    await user.click(screen.getByRole("button", { name: "生成通用母版" }));

    expect(screen.getByRole("heading", { name: "通用母版" })).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("历史记录无法保存");
  });

  it("surfaces a draft persistence failure while the workflow remains mounted", () => {
    vi.useFakeTimers();
    render(<TextWorkflow kind="image-prompt" />);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("quota"); });

    fireEvent.change(screen.getByLabelText("主体"), { target: { value: "秋季仿真花" } });
    act(() => vi.advanceTimersByTime(300));

    expect(screen.getByRole("alert")).toHaveTextContent("历史记录无法保存");
  });

  it("keeps a platform result visible when history persistence fails", async () => {
    const user = userEvent.setup();
    render(<TextWorkflow kind="image-prompt" />);
    await user.type(screen.getByLabelText("主体"), "秋季仿真花");
    await user.type(screen.getByLabelText("场景"), "门廊");
    await user.click(screen.getByRole("button", { name: "生成通用母版" }));
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("quota"); });

    await user.click(screen.getByRole("button", { name: "转换为ChatGPT" }));

    expect(screen.getByRole("heading", { name: "ChatGPT 版本" })).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("历史记录无法保存");
  });

  it("clears copy feedback after a fixed interval", async () => {
    vi.useFakeTimers();
    vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
    render(<TextWorkflow kind="image-prompt" initialEntry={{
      id: "copy-entry",
      kind: "image-prompt",
      title: "Copy entry",
      input: { subject: "花", scene: "门廊" },
      result: { master: "Master", variants: {} },
      createdAt: "2026-07-30T08:00:00.000Z",
      updatedAt: "2026-07-30T08:00:00.000Z",
    }} />);

    fireEvent.click(screen.getByRole("button", { name: "复制通用母版" }));
    await act(async () => { await Promise.resolve(); });
    expect(screen.getByRole("status")).toHaveTextContent("已复制");
    act(() => vi.advanceTimersByTime(2000));

    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("records the most recently regenerated platform even when it was converted before", async () => {
    const user = userEvent.setup();
    render(<TextWorkflow kind="image-prompt" />);
    await user.type(screen.getByLabelText("主体"), "咖啡杯");
    await user.type(screen.getByLabelText("场景"), "窗边桌面");
    await user.click(screen.getByRole("button", { name: "生成通用母版" }));

    await user.click(screen.getByRole("button", { name: "转换为即梦 / 豆包" }));
    await user.click(screen.getByRole("button", { name: "转换为ChatGPT" }));
    await user.click(screen.getByRole("button", { name: "转换为即梦 / 豆包" }));

    expect(loadState().history[0].result?.latestPlatform).toBe("jimeng");
  });
});
