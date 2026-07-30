import { useState } from "react";
import Shell, { type View } from "./components/Shell";

export default function App() {
  const [activeView, setActiveView] = useState<View>("image-prompt");

  return <Shell activeView={activeView} onViewChange={setActiveView} />;
}
