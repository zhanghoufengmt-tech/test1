import { buildUniversalMaster, convertForPlatform } from "./textTemplates";

const completeImageMaster = [
  "图片创作通用母版",
  "主题：秋日家居",
  "主体：秋季仿真花",
  "场景：门廊",
  "风格：杂志摄影",
  "构图：居中",
  "光线：柔和夕阳",
  "画幅：1:1",
  "补充要求：无文字",
].join("\n");

it.each([
  ["jimeng", ["创作指令", "主体", "镜头", "画面效果"]],
  ["chatgpt", ["任务背景", "目标", "约束", "输出格式"]],
  ["midjourney", ["subject:", "scene:", "style:", "--ar 1:1"]],
] as const)("produces direct %s output while preserving every master section", (platform, structure) => {
  const result = convertForPlatform(completeImageMaster, platform, "image-prompt");

  for (const section of ["秋日家居", "秋季仿真花", "门廊", "杂志摄影", "居中", "柔和夕阳", "1:1", "无文字"]) {
    expect(result).toContain(section);
  }
  for (const marker of structure) expect(result).toContain(marker);
  expect(result).not.toMatch(/convert|待处理|改写为|请将/i);
});

it.each(["精简", "专业", "口语化", "营销化"])("uses the selected Chinese rewrite mode %s in the master", (rewriteMode) => {
  const result = buildUniversalMaster("copy-rewrite", {
    original: "新品咖啡豆上市",
    rewriteMode,
  });

  expect(result).toContain(`改写方式：${rewriteMode}`);
});
