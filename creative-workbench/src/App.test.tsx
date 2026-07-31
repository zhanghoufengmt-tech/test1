import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { HistoryEntry } from "./domain/types";
import { saveState } from "./storage/localStore";
import App from "./App";

it("shows all five navigation destinations", () => {
  render(<App />);

  for (const label of ["图片提示词", "短视频脚本", "文案改写", "图片改尺寸", "历史记录"]) {
    expect(screen.getByRole("button", { name: label })).toBeInTheDocument();
  }
});

it("reopens a text history entry with its saved form and result", async () => {
  const entry: HistoryEntry = {
    id: "saved-entry",
    kind: "image-prompt",
    title: "Saved image prompt",
    input: { subject: "Saved subject", scene: "Saved scene" },
    result: { master: "Saved master", variants: {} },
    createdAt: "2026-07-30T08:00:00.000Z",
    updatedAt: "2026-07-30T08:00:00.000Z",
  };
  saveState({ version: 1, history: [entry], drafts: {} });
  const user = userEvent.setup();
  render(<App />);

  await user.click(screen.getByRole("button", { name: "历史记录" }));
  await user.click(screen.getByRole("button", { name: "重新打开" }));

  expect(screen.getByDisplayValue("Saved subject")).toBeInTheDocument();
  expect(screen.getByDisplayValue("Saved master")).toBeInTheDocument();
});

it("shows a workflow description and clears local history only after settings confirmation", async () => {
  saveState({
    version: 1,
    history: [{
      id: "history-entry",
      kind: "image-prompt",
      title: "Saved entry",
      input: { subject: "花", scene: "门廊" },
      result: { master: "Master", variants: {} },
      createdAt: "2026-07-30T08:00:00.000Z",
      updatedAt: "2026-07-30T08:00:00.000Z",
    }],
    drafts: {},
  });
  const user = userEvent.setup();
  render(<App />);

  expect(screen.getByText("生成可直接使用的图片创作提示词。" )).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "设置" }));
  expect(screen.getByText("所有内容仅保存在当前浏览器。" )).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "清空本地历史" }));
  expect(screen.getByText("确认清空本地历史？" )).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "确认清空" }));

  expect(JSON.parse(localStorage.getItem("creative-workbench:v1")!).history).toEqual([]);
});
