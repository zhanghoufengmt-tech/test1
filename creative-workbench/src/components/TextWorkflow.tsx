import { useEffect, useState } from "react";
import { buildUniversalMaster, convertForPlatform } from "../domain/textTemplates";
import type { HistoryEntry, Platform, TextWorkflowKind } from "../domain/types";
import { loadState, saveState, upsertHistory } from "../storage/localStore";
import StatusToast from "./StatusToast";

type Field = {
  key: string;
  label: string;
  required?: boolean;
  options?: { label: string; value: string }[];
  type?: "textarea";
};

type WorkflowConfig = {
  title: string;
  fields: Field[];
};

const workflowConfigs: Record<TextWorkflowKind, WorkflowConfig> = {
  "image-prompt": {
    title: "图片提示词",
    fields: [
      { key: "subject", label: "主体", required: true },
      { key: "scene", label: "场景", required: true },
      { key: "theme", label: "主题" },
      { key: "style", label: "风格" },
      { key: "composition", label: "构图" },
      { key: "lighting", label: "光线" },
      { key: "aspectRatio", label: "画幅" },
      { key: "extra", label: "补充要求", type: "textarea" },
    ],
  },
  "video-script": {
    title: "短视频脚本",
    fields: [
      { key: "theme", label: "主题", required: true },
      { key: "duration", label: "目标时长", required: true },
      { key: "platform", label: "发布平台" },
      { key: "audience", label: "目标受众" },
      { key: "style", label: "内容风格" },
      { key: "extra", label: "补充要求", type: "textarea" },
    ],
  },
  "copy-rewrite": {
    title: "文案改写",
    fields: [
      { key: "original", label: "原文", required: true, type: "textarea" },
      {
        key: "rewriteMode",
        label: "改写方式",
        required: true,
        options: [
          { label: "请选择", value: "" },
          { label: "精简", value: "精简" },
          { label: "专业", value: "专业" },
          { label: "口语化", value: "口语化" },
          { label: "营销化", value: "营销化" },
        ],
      },
      { key: "targetPlatform", label: "目标平台" },
      { key: "extra", label: "补充要求", type: "textarea" },
    ],
  },
};

const platforms: { label: string; value: Platform; heading: string }[] = [
  { label: "即梦 / 豆包", value: "jimeng", heading: "即梦 / 豆包版本" },
  { label: "ChatGPT", value: "chatgpt", heading: "ChatGPT 版本" },
  { label: "Midjourney", value: "midjourney", heading: "Midjourney 版本" },
];

function inputId(kind: TextWorkflowKind, key: string) {
  return `${kind}-${key}`;
}

interface TextWorkflowProps {
  kind: TextWorkflowKind;
  initialEntry?: HistoryEntry;
}

export default function TextWorkflow({ initialEntry, kind }: TextWorkflowProps) {
  const config = workflowConfigs[kind];
  const reopenedEntry = initialEntry?.kind === kind ? initialEntry : null;
  const [fields, setFields] = useState<Record<string, string>>(() => reopenedEntry?.input ?? loadState().drafts[kind] ?? {});
  const [entry, setEntry] = useState<HistoryEntry | null>(reopenedEntry);
  const [error, setError] = useState<string | null>(null);
  const [missingFields, setMissingFields] = useState<Set<string>>(new Set());
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    setFields(reopenedEntry?.input ?? loadState().drafts[kind] ?? {});
    setEntry(reopenedEntry);
    setError(null);
    setMissingFields(new Set());
  }, [initialEntry, kind, reopenedEntry]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const state = loadState();
      const result = saveState({ ...state, drafts: { ...state.drafts, [kind]: fields } });
      if (!result.ok) setError(result.message);
    }, 300);

    return () => {
      window.clearTimeout(timer);
      const state = loadState();
      saveState({ ...state, drafts: { ...state.drafts, [kind]: fields } });
    };
  }, [fields, kind]);

  useEffect(() => {
    if (!toast) return;

    const timer = window.setTimeout(() => setToast(null), 2000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  function updateField(key: string, value: string) {
    setFields((current) => ({ ...current, [key]: value }));
    setMissingFields((current) => {
      const next = new Set(current);
      next.delete(key);
      return next;
    });
    setError(null);
  }

  function createMaster() {
    const missing = config.fields.filter((field) => field.required && !fields[field.key]?.trim());
    if (missing.length) {
      setMissingFields(new Set(missing.map((field) => field.key)));
      setError(`请填写${missing.map((field) => field.label).join("、")}`);
      return;
    }

    try {
      const now = new Date().toISOString();
      const nextEntry: HistoryEntry = {
        id: crypto.randomUUID(),
        kind,
        title: config.title,
        input: fields,
        result: { master: buildUniversalMaster(kind, fields), variants: {} },
        createdAt: now,
        updatedAt: now,
      };
      const result = upsertHistory(nextEntry);
      setEntry(nextEntry);
      setMissingFields(new Set());
      setError(result.ok ? null : result.message);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "无法生成通用母版");
    }
  }

  function convert(platform: Platform) {
    if (!entry?.result) return;

    const now = new Date().toISOString();
    const nextEntry: HistoryEntry = {
      ...entry,
      result: {
        master: entry.result.master,
        variants: {
          ...entry.result.variants,
          [platform]: convertForPlatform(entry.result.master, platform, kind),
        },
        latestPlatform: platform,
      },
      updatedAt: now,
    };
    const result = upsertHistory(nextEntry);
    setEntry(nextEntry);
    setError(result.ok ? null : result.message);
  }

  async function copy(text: string) {
    await navigator.clipboard.writeText(text);
    setToast("已复制");
  }

  return (
    <section className="text-workflow" aria-label={config.title}>
      <div className="workflow-fields">
        {config.fields.map((field) => {
          const id = inputId(kind, field.key);
          const value = fields[field.key] ?? "";
          const isMissing = missingFields.has(field.key);
          const fieldProps = {
            "aria-describedby": isMissing ? "workflow-validation-error" : undefined,
            "aria-invalid": isMissing || undefined,
            required: field.required,
          };
          return (
            <div className="field" key={field.key}>
              <label htmlFor={id}>{field.label}</label>
              {field.options ? (
                <select id={id} onChange={(event) => updateField(field.key, event.target.value)} value={value} {...fieldProps}>
                  {field.options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                </select>
              ) : field.type === "textarea" ? (
                <textarea id={id} onChange={(event) => updateField(field.key, event.target.value)} value={value} {...fieldProps} />
              ) : (
                <input id={id} onChange={(event) => updateField(field.key, event.target.value)} type="text" value={value} {...fieldProps} />
              )}
            </div>
          );
        })}
      </div>

      <button className="primary-button" onClick={createMaster} type="button">生成通用母版</button>
      {error ? <p className="form-error" id="workflow-validation-error" role="alert">{error}</p> : null}

      {entry?.result ? (
        <div className="workflow-results">
          <section className="result-card">
            <h2>通用母版</h2>
            <textarea aria-label="通用母版内容" readOnly value={entry.result.master} />
            <button onClick={() => void copy(entry.result!.master)} type="button">复制通用母版</button>
          </section>

          <div className="platform-actions" aria-label="平台转换">
            {platforms.map((platform) => (
              <button key={platform.value} onClick={() => convert(platform.value)} type="button">
                转换为{platform.label}
              </button>
            ))}
          </div>

          {platforms.map((platform) => {
            const variant = entry.result?.variants[platform.value];
            return variant ? (
              <section className="result-card" key={platform.value}>
                <h2>{platform.heading}</h2>
                <textarea aria-label={`${platform.heading}内容`} readOnly value={variant} />
                <button onClick={() => void copy(variant)} type="button">复制{platform.heading}</button>
              </section>
            ) : null;
          })}
        </div>
      ) : null}

      <StatusToast message={toast} />
    </section>
  );
}
