import { convertForPlatform } from "./textTemplates";
import type { TextWorkflowKind } from "./types";

const masters: Record<TextWorkflowKind, string> = {
  "image-prompt": ["图片创作通用母版", "主题：秋日家居", "主体：仿真花", "场景：门廊", "风格：杂志摄影", "构图：居中", "光线：柔和夕阳", "画幅：1:1", "补充要求：无文字"].join("\n"),
  "video-script": ["短视频脚本通用母版", "主题：周末咖啡店探店", "发布平台：抖音", "目标时长：30秒", "目标受众：城市白领", "内容风格：轻松真实", "补充要求：突出环境氛围", "输出结构：", "- 开头钩子", "- 分段画面", "- 旁白或台词", "- 屏幕字幕", "- 结尾行动引导"].join("\n"),
  "copy-rewrite": ["文案改写通用母版", "原文：这款咖啡豆香气浓郁", "改写方式：营销化", "目标平台：小红书", "补充要求：控制在100字以内", "要求：保持原意，优化结构与表达"].join("\n"),
};

it.each([
  ["image-prompt", "jimeng", ["图片创作指令", "主体：仿真花", "场景与镜头：门廊，居中", "画面效果：杂志摄影，柔和夕阳"]],
  ["image-prompt", "chatgpt", ["任务背景", "创作目标", "输出格式"]],
  ["image-prompt", "midjourney", ["subject: 仿真花", "scene: 门廊", "--ar 1:1"]],
  ["video-script", "jimeng", ["短视频脚本指令", "周末咖啡店探店", "- 开头钩子", "- 结尾行动引导"]],
  ["video-script", "chatgpt", ["脚本目标", "目标时长：30秒", "- 分段画面", "- 结尾行动引导"]],
  ["video-script", "midjourney", ["visual reference only", "not a full video script", "周末咖啡店探店", "- 开头钩子", "- 结尾行动引导"]],
  ["copy-rewrite", "jimeng", ["文案改写指令", "原文：这款咖啡豆香气浓郁", "改写方式：营销化"]],
  ["copy-rewrite", "chatgpt", ["改写目标", "原文：这款咖啡豆香气浓郁", "约束"]],
  ["copy-rewrite", "midjourney", ["visual reference only", "not a full copy rewrite", "source copy: 这款咖啡豆香气浓郁", "rewrite mode: 营销化"]],
] as const)("creates workflow-appropriate direct %s output for %s", (kind, platform, expected) => {
  const result = convertForPlatform(masters[kind], platform, kind);

  for (const section of expected) expect(result).toContain(section);
  expect(result).not.toMatch(/convert the following|待处理|请将/i);
  if (kind !== "image-prompt") expect(result).not.toContain("主体：");
});
