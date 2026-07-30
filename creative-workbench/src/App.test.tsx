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
