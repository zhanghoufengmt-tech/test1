import { useState } from "react";
import ImageResize from "./components/ImageResize";
import History from "./components/History";
import Shell, { type View } from "./components/Shell";
import Settings from "./components/Settings";
import TextWorkflow from "./components/TextWorkflow";
import type { HistoryEntry } from "./domain/types";

function isTextWorkflow(view: View): view is "image-prompt" | "video-script" | "copy-rewrite" {
  return view === "image-prompt" || view === "video-script" || view === "copy-rewrite";
}

export default function App() {
  const [activeView, setActiveView] = useState<View>("image-prompt");
  const [reopenedEntry, setReopenedEntry] = useState<HistoryEntry | null>(null);

  function changeView(view: View) {
    setActiveView(view);
    if (view !== reopenedEntry?.kind) setReopenedEntry(null);
  }

  function reopen(entry: HistoryEntry) {
    setReopenedEntry(entry);
    setActiveView(entry.kind);
  }

  return (
    <Shell activeView={activeView} onViewChange={changeView}>
      {isTextWorkflow(activeView) ? <TextWorkflow initialEntry={reopenedEntry ?? undefined} kind={activeView} /> : null}
      {activeView === "image-resize" ? <ImageResize initialEntry={reopenedEntry ?? undefined} /> : null}
      {activeView === "history" ? <History onReopen={reopen} /> : null}
      {activeView === "settings" ? <Settings /> : null}
    </Shell>
  );
}
