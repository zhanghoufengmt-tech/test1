import { buildUniversalMaster, convertForPlatform } from "./textTemplates";

const imageFields = {
  theme: "秋日家居布置",
  subject: "秋季仿真花",
  scene: "门廊",
  style: "杂志摄影",
  composition: "居中",
  lighting: "柔和夕阳",
  aspectRatio: "1:1",
  extra: "无文字",
};

const videoFields = {
  theme: "周末咖啡店探店",
  platform: "抖音",
  duration: "30秒",
  audience: "城市白领",
  style: "轻松真实",
  extra: "突出环境氛围",
};

const copyFields = {
  original: "这款咖啡豆香气浓郁，适合每天早晨冲泡。",
  rewriteMode: "专业",
  targetPlatform: "小红书",
  extra: "控制在100字以内",
};

it("builds a structured image master", () => {
  const result = buildUniversalMaster("image-prompt", imageFields);

  expect(result).toContain("主体：秋季仿真花");
  expect(result).toContain("场景：门廊");
  expect(result).toContain("画幅：1:1");
});

it("builds a video-script master with script sections", () => {
  const result = buildUniversalMaster("video-script", videoFields);

  expect(result).toContain("主题：周末咖啡店探店");
  expect(result).toContain("目标时长：30秒");
  expect(result).toContain("开头钩子");
  expect(result).toContain("结尾行动引导");
});

it("builds a copy-rewrite master with the rewrite constraints", () => {
  const result = buildUniversalMaster("copy-rewrite", copyFields);

  expect(result).toContain("原文：这款咖啡豆香气浓郁，适合每天早晨冲泡。");
  expect(result).toContain("改写方式：专业");
  expect(result).toContain("补充要求：控制在100字以内");
});

it.each(["jimeng", "chatgpt", "midjourney"] as const)(
  "converts an image master for %s",
  (platform) => {
    const result = convertForPlatform("主体：秋季仿真花", platform, "image-prompt");

    expect(result).toContain("秋季仿真花");
    expect(result.length).toBeGreaterThan(20);
  },
);

it.each(["jimeng", "chatgpt"] as const)(
  "converts a video-script master for %s without generating the video",
  (platform) => {
    const result = convertForPlatform("主题：周末咖啡店探店", platform, "video-script");

    expect(result).toContain("周末咖啡店探店");
    expect(result).toContain("提示词");
  },
);

it.each(["jimeng", "chatgpt"] as const)(
  "converts a copy-rewrite master for %s without executing the rewrite",
  (platform) => {
    const result = convertForPlatform("原文：咖啡豆香气浓郁", platform, "copy-rewrite");

    expect(result).toContain("咖啡豆香气浓郁");
    expect(result).toContain("提示词");
  },
);

it.each(["video-script", "copy-rewrite"] as const)(
  "returns a visual-reference prompt when Midjourney cannot execute %s",
  (kind) => {
    const result = convertForPlatform("主题：周末咖啡店探店", "midjourney", kind);

    expect(result).toContain("不适合执行完整");
    expect(result).toContain("visual reference");
  },
);

it.each([
  ["image-prompt", { subject: "", scene: "门廊" }, "请填写主体"],
  ["image-prompt", { subject: "秋季仿真花", scene: "" }, "请填写场景"],
  ["video-script", { theme: "", duration: "30秒" }, "请填写主题"],
  ["video-script", { theme: "周末咖啡店探店", duration: "" }, "请填写目标时长"],
  ["copy-rewrite", { original: "", rewriteMode: "专业" }, "请填写原文"],
  ["copy-rewrite", { original: "咖啡豆香气浓郁", rewriteMode: "" }, "请选择改写方式"],
] as const)("rejects an empty required field for %s", (kind, fields, message) => {
  expect(() => buildUniversalMaster(kind, fields)).toThrow(message);
});
