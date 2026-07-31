import { useEffect, useRef, useState } from "react";
import { calculateResizePlan, validateResizeInput } from "../domain/imageResize";
import type { HistoryEntry, ImageFormat, ResizeMode } from "../domain/types";
import { upsertHistory } from "../storage/localStore";

const acceptedTypes: ImageFormat[] = ["image/jpeg", "image/png", "image/webp"];
const maxFileSize = 25 * 1024 * 1024;

const presets = [
  { label: "1:1", width: 1080, height: 1080 },
  { label: "16:9", width: 1920, height: 1080 },
  { label: "9:16", width: 1080, height: 1920 },
];

const extensions: Record<ImageFormat, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

interface ImageResizeProps {
  initialEntry?: HistoryEntry;
}

export default function ImageResize({ initialEntry }: ImageResizeProps) {
  const reopenedSettings = initialEntry?.kind === "image-resize" ? initialEntry.imageSettings : undefined;
  const sourceUrl = useRef<string | null>(null);
  const sourceImage = useRef<HTMLImageElement | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [sourceSize, setSourceSize] = useState<{ width: number; height: number } | null>(null);
  const [width, setWidth] = useState(() => String(reopenedSettings?.width ?? ""));
  const [height, setHeight] = useState(() => String(reopenedSettings?.height ?? ""));
  const [mode, setMode] = useState<ResizeMode>(() => reopenedSettings?.mode ?? "contain");
  const [format, setFormat] = useState<ImageFormat>(() => reopenedSettings?.format ?? "image/jpeg");
  const [background, setBackground] = useState<"white" | "transparent">("white");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => () => {
    if (sourceUrl.current) URL.revokeObjectURL(sourceUrl.current);
  }, []);

  function selectPreset(preset: (typeof presets)[number]) {
    setWidth(String(preset.width));
    setHeight(String(preset.height));
    setError(null);
  }

  function updateFormat(nextFormat: ImageFormat) {
    setFormat(nextFormat);
    if (nextFormat === "image/jpeg") setBackground("white");
  }

  function handleFile(file: File | undefined) {
    if (!file) return;

    if (!acceptedTypes.includes(file.type as ImageFormat)) {
      setError("仅支持 JPG、PNG 或 WebP 图片");
      return;
    }
    if (file.size > maxFileSize) {
      setError("图片大小不能超过 25 MB");
      return;
    }

    if (sourceUrl.current) URL.revokeObjectURL(sourceUrl.current);
    const nextUrl = URL.createObjectURL(file);
    sourceUrl.current = nextUrl;
    const image = new Image();
    image.onload = () => {
      if (sourceUrl.current !== nextUrl) return;
      sourceImage.current = image;
      setPreviewUrl(nextUrl);
      setSourceSize({ width: image.naturalWidth, height: image.naturalHeight });
      if (!reopenedSettings) {
        setWidth(String(image.naturalWidth));
        setHeight(String(image.naturalHeight));
      }
      setError(null);
    };
    image.onerror = () => {
      if (sourceUrl.current !== nextUrl) return;
      URL.revokeObjectURL(nextUrl);
      sourceUrl.current = null;
      sourceImage.current = null;
      setPreviewUrl(null);
      setSourceSize(null);
      setError("无法读取这张图片");
    };
    image.src = nextUrl;
  }

  function exportImage() {
    if (!sourceSize || !sourceImage.current) {
      setError("请先选择图片");
      return;
    }

    const input = {
      sourceWidth: sourceSize.width,
      sourceHeight: sourceSize.height,
      targetWidth: Number(width),
      targetHeight: Number(height),
      mode,
    };
    const validationError = validateResizeInput(input);
    if (validationError) {
      setError(validationError);
      return;
    }

    const plan = calculateResizePlan(input);
    const canvas = document.createElement("canvas");
    canvas.width = input.targetWidth;
    canvas.height = input.targetHeight;
    const context = canvas.getContext("2d");
    if (!context) {
      setError("无法创建图片画布");
      return;
    }

    if (format === "image/jpeg" || mode === "contain") {
      const exportBackground = format === "image/jpeg" ? "white" : background;
      context.fillStyle = exportBackground === "white" ? "#ffffff" : "transparent";
      context.fillRect(0, 0, canvas.width, canvas.height);
    }
    context.drawImage(
      sourceImage.current,
      plan.source.x,
      plan.source.y,
      plan.source.width,
      plan.source.height,
      plan.destination.x,
      plan.destination.y,
      plan.destination.width,
      plan.destination.height,
    );

    canvas.toBlob((blob) => {
      if (!blob) {
        setError("图片导出失败");
        return;
      }

      const now = new Date().toISOString();
      const saveResult = upsertHistory({
        id: crypto.randomUUID(),
        kind: "image-resize",
        title: `图片改尺寸 ${input.targetWidth}×${input.targetHeight}`,
        input: {
          sourceWidth: String(input.sourceWidth),
          sourceHeight: String(input.sourceHeight),
        },
        imageSettings: {
          width: input.targetWidth,
          height: input.targetHeight,
          mode,
          format,
        },
        createdAt: now,
        updatedAt: now,
      });
      if (!saveResult.ok) {
        setError(saveResult.message);
      }

      const downloadUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = downloadUrl;
      link.download = `creative-workbench-${input.targetWidth}x${input.targetHeight}.${extensions[format]}`;
      link.click();
      URL.revokeObjectURL(downloadUrl);
      if (saveResult.ok) setError(null);
    }, format);
  }

  return (
    <section className="image-resize" aria-label="图片改尺寸">
      <div className="field">
        <label htmlFor="image-file">选择图片</label>
        <input accept={acceptedTypes.join(",")} id="image-file" onChange={(event) => handleFile(event.target.files?.[0])} type="file" />
        <p className="input-hint">支持 JPG、PNG、WebP，最大 25 MB</p>
      </div>

      {previewUrl ? <img alt="图片预览" className="image-preview" src={previewUrl} /> : null}

      <div className="resize-presets" aria-label="尺寸预设">
        {presets.map((preset) => (
          <button key={preset.label} onClick={() => selectPreset(preset)} type="button">
            {preset.label} ({preset.width}×{preset.height})
          </button>
        ))}
      </div>

      <div className="resize-fields">
        <div className="field">
          <label htmlFor="resize-width">宽度</label>
          <input id="resize-width" inputMode="numeric" min="1" onChange={(event) => setWidth(event.target.value)} type="number" value={width} />
        </div>
        <div className="field">
          <label htmlFor="resize-height">高度</label>
          <input id="resize-height" inputMode="numeric" min="1" onChange={(event) => setHeight(event.target.value)} type="number" value={height} />
        </div>
        <div className="field">
          <label htmlFor="resize-mode">适配方式</label>
          <select id="resize-mode" onChange={(event) => setMode(event.target.value as ResizeMode)} value={mode}>
            <option value="contain">完整显示</option>
            <option value="cover">填满裁切</option>
            <option value="stretch">拉伸填满</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="resize-format">导出格式</label>
          <select id="resize-format" onChange={(event) => updateFormat(event.target.value as ImageFormat)} value={format}>
            <option value="image/jpeg">JPG</option>
            <option value="image/png">PNG</option>
            <option value="image/webp">WebP</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="resize-background">留白背景</label>
          <select aria-describedby={format === "image/jpeg" ? "resize-background-note" : undefined} id="resize-background" onChange={(event) => setBackground(event.target.value as "white" | "transparent")} value={background}>
            <option value="white">白色</option>
            <option disabled={format === "image/jpeg"} value="transparent">透明</option>
          </select>
          {format === "image/jpeg" ? <p className="input-hint" id="resize-background-note">JPG 不支持透明背景，将使用白色。</p> : null}
        </div>
      </div>

      <button className="primary-button" onClick={exportImage} type="button">导出图片</button>
      {error ? <p className="form-error" role="alert">{error}</p> : null}
    </section>
  );
}
