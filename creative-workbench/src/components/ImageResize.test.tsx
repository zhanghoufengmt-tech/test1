import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { storageKey } from "../storage/localStore";
import ImageResize from "./ImageResize";

const sourceUrl = "blob:https://app.test/source-image";

class MockImage {
  naturalWidth = 1600;
  naturalHeight = 900;
  onerror: ((event: Event) => void) | null = null;
  onload: ((event: Event) => void) | null = null;

  set src(_value: string) {
    queueMicrotask(() => this.onload?.(new Event("load")));
  }
}

function imageFile(name = "source-image.png", type = "image/png") {
  return new File(["image"], name, { type });
}

describe("ImageResize", () => {
  const createObjectURL = vi.fn();
  const revokeObjectURL = vi.fn();
  const drawImage = vi.fn();
  const fillRect = vi.fn();
  const toBlob = vi.fn();

  beforeEach(() => {
    localStorage.clear();
    createObjectURL.mockReset().mockReturnValueOnce(sourceUrl).mockReturnValue("blob:https://app.test/download");
    revokeObjectURL.mockReset();
    drawImage.mockReset();
    fillRect.mockReset();
    toBlob.mockReset().mockImplementation((callback: BlobCallback, type?: string) => {
      callback(new Blob(["resized"], { type }));
    });
    vi.stubGlobal("Image", MockImage);
    vi.stubGlobal("URL", { createObjectURL, revokeObjectURL });
    vi.stubGlobal("crypto", { randomUUID: () => "resize-entry" });
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
      drawImage,
      fillRect,
      fillStyle: "",
    } as unknown as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(toBlob);
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => undefined);
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("rejects unsupported image types before creating a preview", () => {
    render(<ImageResize />);

    fireEvent.change(screen.getByLabelText("选择图片"), {
      target: { files: [imageFile("source.gif", "image/gif")] },
    });

    expect(screen.getByRole("alert")).toHaveTextContent("仅支持 JPG、PNG 或 WebP 图片");
    expect(createObjectURL).not.toHaveBeenCalled();
  });

  it("shows feedback when the requested width is invalid", async () => {
    const user = userEvent.setup();
    render(<ImageResize />);
    fireEvent.change(screen.getByLabelText("选择图片"), { target: { files: [imageFile()] } });
    await screen.findByAltText("图片预览");
    await user.clear(screen.getByLabelText("宽度"));
    await user.type(screen.getByLabelText("宽度"), "0");
    await user.click(screen.getByRole("button", { name: "导出图片" }));

    expect(screen.getByRole("alert")).toHaveTextContent("目标图片宽度");
  });

  it("lets the user select the resize mode", async () => {
    const user = userEvent.setup();
    render(<ImageResize />);
    fireEvent.change(screen.getByLabelText("选择图片"), { target: { files: [imageFile()] } });
    await screen.findByAltText("图片预览");

    await user.selectOptions(screen.getByLabelText("适配方式"), "cover");

    expect(screen.getByLabelText("适配方式")).toHaveValue("cover");
  });

  it("exports using the selected MIME type without persisting the source file or object URL", async () => {
    const user = userEvent.setup();
    render(<ImageResize />);
    fireEvent.change(screen.getByLabelText("选择图片"), { target: { files: [imageFile()] } });
    await screen.findByAltText("图片预览");
    await user.selectOptions(screen.getByLabelText("导出格式"), "image/webp");
    await user.click(screen.getByRole("button", { name: "导出图片" }));

    await waitFor(() => expect(toBlob).toHaveBeenCalledWith(expect.any(Function), "image/webp"));
    const saved = localStorage.getItem(storageKey);
    expect(saved).not.toContain("source-image.png");
    expect(saved).not.toContain(sourceUrl);
    expect(JSON.parse(saved!)).toMatchObject({
      history: [{ kind: "image-resize", imageSettings: { format: "image/webp" } }],
    });
  });
});
