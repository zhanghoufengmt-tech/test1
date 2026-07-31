import { describe, expect, it } from "vitest";
import { calculateResizePlan, validateResizeInput } from "./imageResize";

describe("calculateResizePlan", () => {
  const source = {
    sourceWidth: 1600,
    sourceHeight: 900,
    targetWidth: 1000,
    targetHeight: 1000,
  };

  it("centers a contained landscape image in a square destination", () => {
    expect(calculateResizePlan({ ...source, mode: "contain" })).toEqual({
      source: { x: 0, y: 0, width: 1600, height: 900 },
      destination: { x: 0, y: 218.75, width: 1000, height: 562.5 },
    });
  });

  it("crops a landscape image horizontally to cover a square destination", () => {
    expect(calculateResizePlan({ ...source, mode: "cover" })).toEqual({
      source: { x: 350, y: 0, width: 900, height: 900 },
      destination: { x: 0, y: 0, width: 1000, height: 1000 },
    });
  });

  it("stretches the full source into the full destination", () => {
    expect(calculateResizePlan({ ...source, mode: "stretch" })).toEqual({
      source: { x: 0, y: 0, width: 1600, height: 900 },
      destination: { x: 0, y: 0, width: 1000, height: 1000 },
    });
  });
});

describe("validateResizeInput", () => {
  const validInput = {
    sourceWidth: 1600,
    sourceHeight: 900,
    targetWidth: 1000,
    targetHeight: 1000,
    mode: "contain" as const,
  };

  it.each([
    ["sourceWidth", 0, "源图片宽度必须是 1 到 12000 之间的整数像素。"],
    ["targetHeight", 1000.5, "目标图片高度必须是 1 到 12000 之间的整数像素。"],
    ["targetWidth", 12001, "目标图片宽度必须是 1 到 12000 之间的整数像素。"],
  ] as const)("rejects an invalid %s", (dimension, value, message) => {
    expect(validateResizeInput({ ...validInput, [dimension]: value })).toBe(message);
  });

  it("accepts integer dimensions from 1 through 12000", () => {
    expect(
      validateResizeInput({
        sourceWidth: 1,
        sourceHeight: 12000,
        targetWidth: 12000,
        targetHeight: 1,
        mode: "contain",
      }),
    ).toBeNull();
  });
});
