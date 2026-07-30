import type { Platform, TextWorkflowKind } from "./types";

type TemplateFields = Record<string, string | undefined>;

const platformInstructions = {
  jimeng: "请将以下通用母版改写为自然、连贯的中文创作指令，强化主体、镜头与画面效果：",
  chatgpt: "请严格执行以下任务，保留目标、背景、约束和输出格式：",
  midjourney:
    "Convert the following visual brief into concise English Midjourney prompt phrases. End with suitable aspect-ratio advice:",
} satisfies Record<Platform, string>;

function required(fields: TemplateFields, key: string, label: string, verb = "请填写") {
  const value = fields[key]?.trim();

  if (!value) {
    throw new Error(`${verb}${label}`);
  }

  return value;
}

function section(label: string, value?: string) {
  return value?.trim() ? `${label}：${value.trim()}` : "";
}

function joinSections(sections: string[]) {
  return sections.filter(Boolean).join("\n");
}

const builders: Record<TextWorkflowKind, (fields: TemplateFields) => string> = {
  "image-prompt": (fields) =>
    joinSections([
      "图片创作通用母版",
      section("主题", fields.theme),
      `主体：${required(fields, "subject", "主体")}`,
      `场景：${required(fields, "scene", "场景")}`,
      section("风格", fields.style),
      section("构图", fields.composition),
      section("光线", fields.lighting),
      section("画幅", fields.aspectRatio),
      section("补充要求", fields.extra),
    ]),
  "video-script": (fields) =>
    joinSections([
      "短视频脚本通用母版",
      `主题：${required(fields, "theme", "主题")}`,
      section("发布平台", fields.platform),
      `目标时长：${required(fields, "duration", "目标时长")}`,
      section("目标受众", fields.audience),
      section("内容风格", fields.style),
      section("补充要求", fields.extra),
      "输出结构：",
      "- 开头钩子",
      "- 分段画面",
      "- 旁白或台词",
      "- 屏幕字幕",
      "- 结尾行动引导",
    ]),
  "copy-rewrite": (fields) =>
    joinSections([
      "文案改写通用母版",
      `原文：${required(fields, "original", "原文")}`,
      `改写方式：${required(fields, "rewriteMode", "改写方式", "请选择")}`,
      section("目标平台", fields.targetPlatform),
      section("补充要求", fields.extra),
      "要求：保持原意，优化结构与表达，不宣称任务已被执行。",
    ]),
};

export function buildUniversalMaster(kind: TextWorkflowKind, fields: TemplateFields) {
  return builders[kind](fields);
}

export function convertForPlatform(
  master: string,
  platform: Platform,
  kind: TextWorkflowKind,
) {
  if (platform === "midjourney" && kind !== "image-prompt") {
    return [
      `Midjourney 不适合执行完整的${kind === "video-script" ? "视频脚本" : "文案改写"}任务。`,
      "以下内容仅作为 visual reference prompt，用于生成相关视觉参考：",
      "Convert this brief into concise English visual prompt phrases and include aspect-ratio advice:",
      master,
    ].join("\n\n");
  }

  return [platformInstructions[platform], "以下是待处理的平台提示词完整通用母版：", master].join("\n\n");
}
