import type { ResizeInput, ResizePlan } from "./types";

const dimensions = [
  ["sourceWidth", "源图片宽度"],
  ["sourceHeight", "源图片高度"],
  ["targetWidth", "目标图片宽度"],
  ["targetHeight", "目标图片高度"],
] as const;

export function validateResizeInput(input: ResizeInput): string | null {
  for (const [name, label] of dimensions) {
    const value = input[name];
    if (!Number.isInteger(value) || value < 1 || value > 12000) {
      return `${label}必须是 1 到 12000 之间的整数像素。`;
    }
  }

  return null;
}

export function calculateResizePlan(input: ResizeInput): ResizePlan {
  const source = { x: 0, y: 0, width: input.sourceWidth, height: input.sourceHeight };
  const destination = { x: 0, y: 0, width: input.targetWidth, height: input.targetHeight };

  if (input.mode === "stretch") {
    return { source, destination };
  }

  const containScale = Math.min(
    input.targetWidth / input.sourceWidth,
    input.targetHeight / input.sourceHeight,
  );
  const coverScale = Math.max(
    input.targetWidth / input.sourceWidth,
    input.targetHeight / input.sourceHeight,
  );

  if (input.mode === "contain") {
    const width = input.sourceWidth * containScale;
    const height = input.sourceHeight * containScale;
    return {
      source,
      destination: {
        x: (input.targetWidth - width) / 2,
        y: (input.targetHeight - height) / 2,
        width,
        height,
      },
    };
  }

  const width = input.targetWidth / coverScale;
  const height = input.targetHeight / coverScale;
  return {
    source: {
      x: (input.sourceWidth - width) / 2,
      y: (input.sourceHeight - height) / 2,
      width,
      height,
    },
    destination,
  };
}
