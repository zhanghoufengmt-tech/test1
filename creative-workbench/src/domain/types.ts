export type TextWorkflowKind = "image-prompt" | "video-script" | "copy-rewrite";
export type Platform = "jimeng" | "chatgpt" | "midjourney";
export type ResizeMode = "contain" | "cover" | "stretch";
export type ImageFormat = "image/jpeg" | "image/png" | "image/webp";
export type WorkflowView = TextWorkflowKind | "image-resize" | "history";

export interface ResizeInput {
  sourceWidth: number;
  sourceHeight: number;
  targetWidth: number;
  targetHeight: number;
  mode: ResizeMode;
}

export interface ResizePlan {
  source: { x: number; y: number; width: number; height: number };
  destination: { x: number; y: number; width: number; height: number };
}

export interface TextResult {
  master: string;
  variants: Partial<Record<Platform, string>>;
  latestPlatform?: Platform;
}

export interface HistoryEntry {
  id: string;
  kind: TextWorkflowKind | "image-resize";
  title: string;
  input: Record<string, string>;
  result?: TextResult;
  imageSettings?: {
    width: number;
    height: number;
    mode: ResizeMode;
    format: ImageFormat;
  };
  createdAt: string;
  updatedAt: string;
}

export interface PersistedState {
  version: 1;
  history: HistoryEntry[];
  drafts: Partial<Record<TextWorkflowKind, Record<string, string>>>;
}
