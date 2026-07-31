import { useEffect, useState } from "react";
import { loadState, saveState } from "../storage/localStore";
import StatusToast from "./StatusToast";

export default function Settings() {
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!message) return;

    const timer = window.setTimeout(() => setMessage(null), 2000);
    return () => window.clearTimeout(timer);
  }, [message]);

  function clearHistory() {
    const result = saveState({ ...loadState(), history: [] });
    setConfirming(false);
    setMessage(result.ok ? "本地历史已清空" : result.message);
  }

  return (
    <section className="settings" aria-label="设置">
      <p>所有内容仅保存在当前浏览器。</p>
      <p className="input-hint">清除站点数据会移除历史记录和未完成草稿；源图片不会保存。</p>
      {confirming ? (
        <div className="settings-confirmation">
          <p>确认清空本地历史？</p>
          <button onClick={() => setConfirming(false)} type="button">取消</button>
          <button className="primary-button" onClick={clearHistory} type="button">确认清空</button>
        </div>
      ) : <button className="primary-button" onClick={() => setConfirming(true)} type="button">清空本地历史</button>}
      <StatusToast message={message} />
    </section>
  );
}
