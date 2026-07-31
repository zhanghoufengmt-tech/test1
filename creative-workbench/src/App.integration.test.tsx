import { afterEach, beforeEach, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "./App";
import { navigationItems } from "./components/Shell";

function expectAllControlsToHaveAccessibleNames(container: HTMLElement) {
  for (const control of container.querySelectorAll("input, select, textarea, button")) {
    expect(control).toHaveAccessibleName();
  }
}

beforeEach(() => localStorage.clear());
afterEach(() => localStorage.clear());

it("persists a draft while reopening a saved image prompt from history", async () => {
  const user = userEvent.setup();
  const { container } = render(<App />);

  expectAllControlsToHaveAccessibleNames(container);
  const [subject, scene] = screen.getAllByRole("textbox");
  await user.type(subject, "Harbor sunrise");
  await user.type(scene, "Misty waterfront");
  await user.click(container.querySelector(".primary-button")!);
  expectAllControlsToHaveAccessibleNames(container);
  for (const button of container.querySelectorAll(".platform-actions button")) {
    await user.click(button);
  }
  expectAllControlsToHaveAccessibleNames(container);

  await user.click(screen.getByRole("button", { name: navigationItems[4].label }));
  expectAllControlsToHaveAccessibleNames(container);

  const savedEntry = screen.getByTestId("history-entry");
  await user.click(within(savedEntry).getAllByRole("button")[0]);
  expect(screen.getByDisplayValue("Harbor sunrise")).toBeInTheDocument();
  expect(screen.getByDisplayValue("Misty waterfront")).toBeInTheDocument();
  expect((container.querySelector(".result-card textarea") as HTMLTextAreaElement).value).toContain("Harbor sunrise");

  await user.click(screen.getByRole("button", { name: navigationItems[1].label }));
  expectAllControlsToHaveAccessibleNames(container);
  await user.click(screen.getByRole("button", { name: navigationItems[2].label }));
  expectAllControlsToHaveAccessibleNames(container);
  await user.click(screen.getByRole("button", { name: navigationItems[3].label }));
  expectAllControlsToHaveAccessibleNames(container);
  await user.click(screen.getByRole("button", { name: navigationItems[0].label }));
  expect(screen.getByDisplayValue("Harbor sunrise")).toBeInTheDocument();
  expect(screen.getByDisplayValue("Misty waterfront")).toBeInTheDocument();
});
