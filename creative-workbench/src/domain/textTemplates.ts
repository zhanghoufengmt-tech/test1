import type { Platform, TextWorkflowKind } from "./types";

type TemplateFields = Record<string, string | undefined>;

const midjourneyLabels: Record<string, string> = {
  主题: "theme",
  主体: "subject",
  场景: "scene",
  风格: "style",
  构图: "composition",
  光线: "lighting",
  画幅: "aspect ratio",
  补充要求: "details",
  发布平台: "platform",
  目标时长: "duration",
  目标受众: "audience",
  内容风格: "content style",
  原文: "source copy",
  改写方式: "rewrite mode",
  目标平台: "target platform",
};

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
  _kind: TextWorkflowKind,
) {
  const sections = Object.fromEntries(
    master.split("\n").flatMap((line) => {
      const [label, ...value] = line.split("：");
      return value.length ? [[label, value.join("：")]] : [];
    }),
  );

  if (platform === "jimeng") {
    return [
      "创作指令",
      `主体：${sections.主体 ?? ""}`,
      `场景与镜头：${[sections.场景, sections.构图].filter(Boolean).join("，")}`,
      `画面效果：${[sections.风格, sections.光线].filter(Boolean).join("，")}`,
      master,
    ].filter(Boolean).join("\n");
  }

  if (platform === "chatgpt") {
    return [
      "任务背景",
      master,
      "目标",
      "基于以上信息生成一致、可直接使用的内容。",
      "约束",
      "保留所有给定事实、风格和补充要求。",
      "输出格式",
      "按任务所需的清晰结构输出。",
    ].join("\n");
  }

  const promptParts = master.split("\n").flatMap((line) => {
    const [label, ...value] = line.split("：");
    if (!value.length) return [];
    const content = value.join("：");
    return [`${midjourneyLabels[label] ?? "details"}: ${content}`];
  });
  const aspectRatio = sections.画幅 ?? "1:1";
  return [...promptParts, `--ar ${aspectRatio}`, "--stylize 100"].join(", ");
}
