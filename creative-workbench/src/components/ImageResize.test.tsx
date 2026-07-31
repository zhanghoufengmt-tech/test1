import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { HistoryEntry } from "../domain/types";
import { storageKey } from "../storage/localStore";
import ImageResize from "./ImageResize";

const sourceUrl = "blob:https://app.test/source-image";
const imageConstructor = vi.fn();

class MockImage {
  naturalWidth = 1600;
  naturalHeight = 900;
  onerror: ((event: Event) => void) | null = null;
  onload: ((event: Event) => void) | null = null;

  constructor() {
    imageConstructor();
  }

  set src(_value: string) {
    queueMicrotask(() => this.onload?.(new Event("load")));
  }
}

function imageFile(name = "source-image.png", type = "image/png") {
  return new File(["image"], name, { type });
}

function oversizedImageFile() {
  const file = imageFile();
  Object.defineProperty(file, "size", { value: 25 * 1024 * 1024 + 1 });
  return file;
}

describe("ImageResize", () => {
  const createObjectURL = vi.fn();
  const revokeObjectURL = vi.fn();
  const drawImage = vi.fn();
  const fillRect = vi.fn();
  const toBlob = vi.fn();
  const canvasContext = {
    drawImage,
    fillRect,
    fillStyle: "",
  } as unknown as CanvasRenderingContext2D;

  beforeEach(() => {
    localStorage.clear();
    createObjectURL.mockReset().mockReturnValueOnce(sourceUrl).mockReturnValue("blob:https://app.test/download");
    revokeObjectURL.mockReset();
    imageConstructor.mockReset();
    drawImage.mockReset();
    fillRect.mockReset();
    toBlob.mockReset().mockImplementation((callback: BlobCallback, type?: string) => {
      callback(new Blob(["resized"], { type }));
    });
    canvasContext.fillStyle = "";
    vi.stubGlobal("Image", MockImage);
    vi.stubGlobal("URL", { createObjectURL, revokeObjectURL });
    vi.stubGlobal("crypto", { randomUUID: () => "resize-entry" });
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(canvasContext);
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

  it("rejects an oversized image before creating an object URL or decoding", () => {
    render(<ImageResize />);

    fireEvent.change(screen.getByLabelText("选择图片"), { target: { files: [oversizedImageFile()] } });

    expect(screen.getByRole("alert")).toHaveTextContent("图片大小不能超过 25 MB");
    expect(createObjectURL).not.toHaveBeenCalled();
    expect(imageConstructor).not.toHaveBeenCalled();
  });

  it("revokes the previous preview URL when replacing an image", async () => {
    const firstUrl = "blob:https://app.test/first";
    const secondUrl = "blob:https://app.test/second";
    createObjectURL.mockReset().mockReturnValueOnce(firstUrl).mockReturnValueOnce(secondUrl);
    render(<ImageResize />);
    const input = screen.getByLabelText("选择图片");
    fireEvent.change(input, { target: { files: [imageFile("first.png")] } });
    await screen.findByAltText("图片预览");
    fireEvent.change(input, { target: { files: [imageFile("second.png")] } });

    await waitFor(() => expect(revokeObjectURL).toHaveBeenCalledWith(firstUrl));
  });

  it("revokes the current preview URL when unmounted", async () => {
    const { unmount } = render(<ImageResize />);
    fireEvent.change(screen.getByLabelText("选择图片"), { target: { files: [imageFile()] } });
    await screen.findByAltText("图片预览");

    unmount();

    expect(revokeObjectURL).toHaveBeenCalledWith(sourceUrl);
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

  it("restores resize settings from a reopened history entry", () => {
    const entry: HistoryEntry = {
      id: "resize-history",
      kind: "image-resize",
      title: "Saved resize",
      input: { sourceWidth: "1600", sourceHeight: "900" },
      imageSettings: { width: 1080, height: 1920, mode: "cover", format: "image/webp" },
      createdAt: "2026-07-30T08:00:00.000Z",
      updatedAt: "2026-07-30T08:00:00.000Z",
    };

    render(<ImageResize initialEntry={entry} />);

    expect(screen.getByLabelText("宽度")).toHaveValue(1080);
    expect(screen.getByLabelText("高度")).toHaveValue(1920);
    expect(screen.getByLabelText("适配方式")).toHaveValue("cover");
    expect(screen.getByLabelText("导出格式")).toHaveValue("image/webp");
  });

  it("changes a transparent contain background to white for JPEG export", async () => {
    const user = userEvent.setup();
    render(<ImageResize />);
    fireEvent.change(screen.getByLabelText("选择图片"), { target: { files: [imageFile()] } });
    await screen.findByAltText("图片预览");
    await user.selectOptions(screen.getByLabelText("导出格式"), "image/png");
    await user.selectOptions(screen.getByLabelText("留白背景"), "transparent");
    await user.selectOptions(screen.getByLabelText("导出格式"), "image/jpeg");

    expect(screen.getByLabelText("留白背景")).toHaveValue("white");
    expect(screen.getByRole("option", { name: "透明" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "导出图片" }));

    await waitFor(() => expect(toBlob).toHaveBeenCalled());
    expect(canvasContext.fillStyle).toBe("#ffffff");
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

  it("keeps reopened target settings after selecting a replacement source image", async () => {
    const entry: HistoryEntry = {
      id: "resize-history",
      kind: "image-resize",
      title: "Saved resize",
      input: { sourceWidth: "800", sourceHeight: "800" },
      imageSettings: { width: 1080, height: 1920, mode: "cover", format: "image/webp" },
      createdAt: "2026-07-30T08:00:00.000Z",
      updatedAt: "2026-07-30T08:00:00.000Z",
    };
    render(<ImageResize initialEntry={entry} />);

    fireEvent.change(screen.getByLabelText("选择图片"), { target: { files: [imageFile()] } });
    await screen.findByAltText("图片预览");

    expect(screen.getByLabelText("宽度")).toHaveValue(1080);
    expect(screen.getByLabelText("高度")).toHaveValue(1920);
    expect(screen.getByLabelText("适配方式")).toHaveValue("cover");
    expect(screen.getByLabelText("导出格式")).toHaveValue("image/webp");
  });

  it.each(["cover", "stretch"] as const)("fills the full JPEG canvas white for %s", async (mode) => {
    const user = userEvent.setup();
    render(<ImageResize />);
    fireEvent.change(screen.getByLabelText("选择图片"), { target: { files: [imageFile()] } });
    await screen.findByAltText("图片预览");
    await user.selectOptions(screen.getByLabelText("适配方式"), mode);
    fillRect.mockClear();

    await user.click(screen.getByRole("button", { name: "导出图片" }));

    await waitFor(() => expect(toBlob).toHaveBeenCalled());
    expect(canvasContext.fillStyle).toBe("#ffffff");
    expect(fillRect).toHaveBeenCalledWith(0, 0, 1600, 900);
  });

  it("downloads a valid export even when saving its history entry fails", async () => {
    const user = userEvent.setup();
    const download = vi.spyOn(HTMLAnchorElement.prototype, "click");
    render(<ImageResize />);
    fireEvent.change(screen.getByLabelText("选择图片"), { target: { files: [imageFile()] } });
    await screen.findByAltText("图片预览");
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("quota"); });

    await user.click(screen.getByRole("button", { name: "导出图片" }));

    await waitFor(() => expect(toBlob).toHaveBeenCalled());
    expect(download).toHaveBeenCalledOnce();
    expect(screen.getByRole("alert")).toHaveTextContent("历史记录无法保存");
  });
});
