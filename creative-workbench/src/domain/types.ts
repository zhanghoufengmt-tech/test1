export type TextWorkflowKind = "image-prompt" | "video-script" | "copy-rewrite";
export type Platform = "jimeng" | "chatgpt" | "midjourney";
export type ResizeMode = "contain" | "cover" | "stretch";
export type ImageFormat = "image/jpeg" | "image/png" | "image/webp";
export type WorkflowView = TextWorkflowKind | "image-resize" | "history";

export interface TextResult {
  master: string;
  variants: Partial<Record<Platform, string>>;
}
