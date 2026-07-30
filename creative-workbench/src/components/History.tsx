import { useEffect, useMemo, useState } from "react";
import type { HistoryEntry } from "../domain/types";
import { deleteHistory, loadState, restoreHistory } from "../storage/localStore";

const workflows = [
  { value: "all", label: "全部工作流" },
  { value: "image-prompt", label: "图片提示词" },
  { value: "video-script", label: "短视频脚本" },
  { value: "copy-rewrite", label: "文案改写" },
  { value: "image-resize", label: "图片改尺寸" },
] as const;

interface HistoryProps {
  onReopen: (entry: HistoryEntry) => void;
}

export default function History({ onReopen }: HistoryProps) {
  const [history, setHistory] = useState(() => loadState().history);
  const [workflow, setWorkflow] = useState<(typeof workflows)[number]["value"]>("all");
  const [query, setQuery] = useState("");
  const [pendingDelete, setPendingDelete] = useState<HistoryEntry | null>(null);
  const [deletedEntry, setDeletedEntry] = useState<HistoryEntry | null>(null);

  const entries = useMemo(() => {
    const search = query.trim().toLocaleLowerCase();
    return history
      .filter((entry) => workflow === "all" || entry.kind === workflow)
      .filter((entry) => {
        const content = `${entry.title} ${Object.values(entry.input).join(" ")}`.toLocaleLowerCase();
        return !search || content.includes(search);
      })
      .sort((left, right) => Date.parse(right.updatedAt) - Date.parse(left.updatedAt));
  }, [history, query, workflow]);

  useEffect(() => {
    if (!deletedEntry) return;

    const timer = window.setTimeout(() => setDeletedEntry(null), 5000);
    return () => window.clearTimeout(timer);
  }, [deletedEntry]);

  function confirmDelete() {
    if (!pendingDelete) return;

    const result = deleteHistory(pendingDelete.id);
    if (result.ok && result.snapshot) {
      setHistory(loadState().history);
      setDeletedEntry(result.snapshot);
    }
    setPendingDelete(null);
  }

  function undoDelete() {
    if (!deletedEntry) return;

    const result = restoreHistory(deletedEntry);
    if (result.ok) {
      setHistory(loadState().history);
      setDeletedEntry(null);
    }
  }

  return (
    <section className="history" aria-label="历史记录">
      <div className="history-filters">
        <label>
          搜索历史
          <input onChange={(event) => setQuery(event.target.value)} type="search" value={query} />
        </label>
        <label>
          工作流
          <select onChange={(event) => setWorkflow(event.target.value as typeof workflow)} value={workflow}>
            {workflows.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
          </select>
        </label>
      </div>

      <div className="history-list">
        {entries.map((entry) => (
          <article className="history-entry" data-testid="history-entry" key={entry.id}>
            <div>
              <h2>{entry.title}</h2>
              <p>{Object.values(entry.input).join(" · ")}</p>
            </div>
            <div className="history-actions">
              <button onClick={() => onReopen(entry)} type="button">重新打开</button>
              <button onClick={() => setPendingDelete(entry)} type="button">删除</button>
            </div>
          </article>
        ))}
      </div>

      {entries.length === 0 ? <p className="input-hint">没有匹配的历史记录</p> : null}

      {deletedEntry ? (
        <p className="history-undo" role="status">
          已删除历史记录。<button onClick={undoDelete} type="button">撤销</button>
        </p>
      ) : null}

      {pendingDelete ? (
        <dialog aria-label="确认删除" open>
          <p>确定要删除这条历史记录吗？</p>
          <div className="history-actions">
            <button onClick={() => setPendingDelete(null)} type="button">取消</button>
            <button onClick={confirmDelete} type="button">确认删除</button>
          </div>
        </dialog>
      ) : null}
    </section>
  );
}
