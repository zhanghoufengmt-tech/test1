import { useState } from "react";
import ImageResize from "./components/ImageResize";
import Shell, { type View } from "./components/Shell";
import TextWorkflow from "./components/TextWorkflow";

function isTextWorkflow(view: View): view is "image-prompt" | "video-script" | "copy-rewrite" {
  return view === "image-prompt" || view === "video-script" || view === "copy-rewrite";
}

export default function App() {
  const [activeView, setActiveView] = useState<View>("image-prompt");

  return (
    <Shell activeView={activeView} onViewChange={setActiveView}>
      {isTextWorkflow(activeView) ? <TextWorkflow kind={activeView} /> : null}
      {activeView === "image-resize" ? <ImageResize /> : null}
    </Shell>
  );
}
