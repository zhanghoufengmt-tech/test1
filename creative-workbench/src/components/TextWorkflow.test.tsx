import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { loadState, storageKey } from "../storage/localStore";
import TextWorkflow from "./TextWorkflow";

describe("TextWorkflow", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.stubGlobal("crypto", { randomUUID: () => "entry-1" });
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
    await user.selectOptions(screen.getByLabelText("改写方式"), "concise");
    await user.click(screen.getByRole("button", { name: "生成通用母版" }));
    await user.click(screen.getByRole("button", { name: "复制通用母版" }));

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
});
