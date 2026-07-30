import { render, screen } from "@testing-library/react";
import App from "./App";

it("shows all five navigation destinations", () => {
  render(<App />);

  for (const label of ["图片提示词", "短视频脚本", "文案改写", "图片改尺寸", "历史记录"]) {
    expect(screen.getByRole("button", { name: label })).toBeInTheDocument();
  }
});
