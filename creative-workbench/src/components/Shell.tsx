import type { ReactNode } from "react";

export const navigationItems = [
  { id: "image-prompt", label: "图片提示词" },
  { id: "video-script", label: "短视频脚本" },
  { id: "copy-rewrite", label: "文案改写" },
  { id: "image-resize", label: "图片改尺寸" },
  { id: "history", label: "历史记录" },
] as const;

export type View = (typeof navigationItems)[number]["id"];

interface ShellProps {
  activeView: View;
  children?: ReactNode;
  onViewChange: (view: View) => void;
}

export default function Shell({ activeView, children, onViewChange }: ShellProps) {
  return (
    <div className="shell">
      <aside className="sidebar">
        <p className="brand">创作工作台</p>
        <nav aria-label="创作工具">
          {navigationItems.map((item) => (
            <button
              aria-current={item.id === activeView ? "page" : undefined}
              className="nav-button"
              key={item.id}
              onClick={() => onViewChange(item.id)}
              type="button"
            >
              {item.label}
            </button>
          ))}
        </nav>
      </aside>
      <main>
        <h1>{navigationItems.find((item) => item.id === activeView)?.label}</h1>
        {children}
      </main>
    </div>
  );
}
