# Personal AI Creative Workbench Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build an offline-first personal creative workbench with three text workflows, platform-specific prompt conversion, local history, and single-image resizing.

**Architecture:** A Vite-powered React and TypeScript single-page app runs entirely in the browser. Pure domain modules build text templates and resize plans; React components orchestrate forms and previews; browser storage persists text history and drafts without retaining source image files.

**Tech Stack:** Vite 7, React 19, TypeScript 5, Vitest 3, Testing Library, browser Canvas API, CSS

## Global Constraints

- The app must work offline after its static assets have loaded.
- No account, server, database, cloud sync, payment, AI API, batch image processing, or complex project management.
- User images must stay on the current device and must not be persisted.
- Text workflows must create a universal master before optional JiMeng/Doubao, ChatGPT, or Midjourney conversion.
- History must survive refresh and restore the most recent unfinished text draft.
- Support current desktop Chrome and Edge; narrow screens must remain usable.
- Keep dependencies limited to the stack listed above.
- The workspace is not currently a Git repository; initialize Git before the first commit if the user approves implementation.

---

## Planned File Structure

```text
creative-workbench/
├── package.json
├── tsconfig.json
├── vite.config.ts
├── index.html
└── src/
    ├── main.tsx                    # React entry point
    ├── App.tsx                     # Shell, navigation, active workflow
    ├── styles.css                  # Editorial visual system and responsive layout
    ├── domain/
    │   ├── types.ts                # Shared workflow and history types
    │   ├── textTemplates.ts        # Universal masters and platform conversion
    │   ├── textTemplates.test.ts
    │   ├── imageResize.ts          # Resize geometry and validation
    │   └── imageResize.test.ts
    ├── storage/
    │   ├── localStore.ts           # Versioned localStorage adapter
    │   └── localStore.test.ts
    ├── components/
    │   ├── Shell.tsx               # Sidebar, header, responsive frame
    │   ├── TextWorkflow.tsx        # Shared form/results flow
    │   ├── ImageResize.tsx         # File preview, canvas render, download
    │   ├── History.tsx             # Search, filter, reopen, delete, undo
    │   └── StatusToast.tsx         # Copy/save/error feedback
    └── test/
        └── setup.ts                # Testing Library cleanup
```

## Public Interfaces

```ts
type TextWorkflowKind = "image-prompt" | "video-script" | "copy-rewrite";
type Platform = "jimeng" | "chatgpt" | "midjourney";
type ResizeMode = "contain" | "cover" | "stretch";

function buildUniversalMaster(kind: TextWorkflowKind, fields: Record<string, string>): string;
function convertForPlatform(master: string, platform: Platform, kind: TextWorkflowKind): string;
function calculateResizePlan(input: ResizeInput): ResizePlan;
function loadState(): PersistedState;
function saveState(state: PersistedState): SaveResult;
```

---

### Task 1: Create the Tested Application Shell

**Files:**
- Create: `creative-workbench/package.json`
- Create: `creative-workbench/tsconfig.json`
- Create: `creative-workbench/vite.config.ts`
- Create: `creative-workbench/index.html`
- Create: `creative-workbench/src/main.tsx`
- Create: `creative-workbench/src/App.tsx`
- Create: `creative-workbench/src/App.test.tsx`
- Create: `creative-workbench/src/components/Shell.tsx`
- Create: `creative-workbench/src/styles.css`
- Create: `creative-workbench/src/test/setup.ts`

**Interfaces:**
- Consumes: none
- Produces: `App`, `Shell`, and the navigation identifiers used by later workflow components

- [ ] **Step 1: Create the package and test configuration**

```json
{
  "name": "personal-ai-creative-workbench",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc --noEmit && vite build",
    "test": "vitest run",
    "test:watch": "vitest"
  },
  "dependencies": {
    "react": "^19.1.0",
    "react-dom": "^19.1.0"
  },
  "devDependencies": {
    "@testing-library/jest-dom": "^6.6.3",
    "@testing-library/react": "^16.3.0",
    "@testing-library/user-event": "^14.6.1",
    "@types/react": "^19.1.8",
    "@types/react-dom": "^19.1.6",
    "@vitejs/plugin-react": "^4.6.0",
    "jsdom": "^26.1.0",
    "typescript": "^5.8.3",
    "vite": "^7.0.0",
    "vitest": "^3.2.4"
  }
}
```

Configure Vitest in `vite.config.ts` with `environment: "jsdom"` and `setupFiles: "./src/test/setup.ts"`. Configure strict TypeScript with `jsx: "react-jsx"`.

- [ ] **Step 2: Write a failing shell test in `src/App.test.tsx`**

```tsx
import { render, screen } from "@testing-library/react";
import App from "./App";

it("shows all five navigation destinations", () => {
  render(<App />);
  for (const label of ["图片提示词", "短视频脚本", "文案改写", "图片改尺寸", "历史记录"]) {
    expect(screen.getByRole("button", { name: label })).toBeInTheDocument();
  }
});
```

- [ ] **Step 3: Run the shell test and confirm the red state**

Run: `cd creative-workbench; npm install; npm test -- src/App.test.tsx`

Expected: FAIL because `App.tsx` does not yet render the navigation buttons.

- [ ] **Step 4: Implement the minimal shell**

`App.tsx` owns an `activeView` union and renders `Shell`. `Shell.tsx` renders five buttons from a constant array, marks the active item with `aria-current="page"`, and reserves a `<main>` for the selected workflow. Add the approved warm editorial palette in `styles.css`: `#efe9df` page background, `#fffdf8` content surface, `#d65a31` accent, and `#332d27` primary text. At `max-width: 760px`, turn the sidebar into a horizontally scrollable navigation row.

- [ ] **Step 5: Verify the shell**

Run: `cd creative-workbench; npm test -- src/App.test.tsx; npm run build`

Expected: the test passes and Vite creates `dist/` without TypeScript errors.

- [ ] **Step 6: Commit**

```powershell
git add creative-workbench
git commit -m "feat: create creative workbench shell"
```

---

### Task 2: Implement Universal Masters and Platform Conversion

**Files:**
- Create: `creative-workbench/src/domain/types.ts`
- Create: `creative-workbench/src/domain/textTemplates.ts`
- Create: `creative-workbench/src/domain/textTemplates.test.ts`

**Interfaces:**
- Consumes: `TextWorkflowKind`, `Platform`
- Produces: `buildUniversalMaster(kind, fields)` and `convertForPlatform(master, platform, kind)`

- [ ] **Step 1: Define domain types**

```ts
export type TextWorkflowKind = "image-prompt" | "video-script" | "copy-rewrite";
export type Platform = "jimeng" | "chatgpt" | "midjourney";
export type ResizeMode = "contain" | "cover" | "stretch";
export type ImageFormat = "image/jpeg" | "image/png" | "image/webp";
export type WorkflowView = TextWorkflowKind | "image-resize" | "history";

export interface TextResult {
  master: string;
  variants: Partial<Record<Platform, string>>;
}
```

- [ ] **Step 2: Write failing tests for all workflows and platforms**

```ts
import { buildUniversalMaster, convertForPlatform } from "./textTemplates";

it("builds a structured image master", () => {
  const result = buildUniversalMaster("image-prompt", {
    subject: "秋季仿真花", scene: "门廊", style: "杂志摄影", composition: "居中",
    lighting: "柔和夕阳", aspectRatio: "1:1", extra: "无文字"
  });
  expect(result).toContain("主体：秋季仿真花");
  expect(result).toContain("画幅：1:1");
});

it.each(["jimeng", "chatgpt", "midjourney"] as const)(
  "converts the master for %s", platform => {
    const result = convertForPlatform("主体：秋季仿真花", platform, "image-prompt");
    expect(result).toContain("秋季仿真花");
    expect(result.length).toBeGreaterThan(20);
  }
);

it("rejects an empty required field", () => {
  expect(() => buildUniversalMaster("video-script", { theme: "" }))
    .toThrow("请填写主题");
});
```

- [ ] **Step 3: Verify tests fail**

Run: `cd creative-workbench; npm test -- src/domain/textTemplates.test.ts`

Expected: FAIL because the exported functions do not exist.

- [ ] **Step 4: Implement deterministic template builders**

Use explicit builder maps rather than model calls. Each workflow validates its required fields and joins labeled sections. Platform conversion wraps the complete master:

```ts
const platformInstructions = {
  jimeng: "请将以下通用母版改写为自然、连贯的中文创作指令，强化主体、镜头与画面效果：",
  chatgpt: "请严格执行以下任务，保留目标、背景、约束和输出格式：",
  midjourney: "Convert the following visual brief into concise English Midjourney prompt phrases. End with suitable aspect-ratio advice:"
} satisfies Record<Platform, string>;
```

For `video-script` and `copy-rewrite`, the Midjourney conversion must explain that Midjourney is unsuitable for executing the full task and return a visual-reference prompt derived from the master instead of pretending to rewrite prose.

- [ ] **Step 5: Verify domain behavior**

Run: `cd creative-workbench; npm test -- src/domain/textTemplates.test.ts`

Expected: all template tests pass.

- [ ] **Step 6: Commit**

```powershell
git add creative-workbench/src/domain
git commit -m "feat: add text workflow templates"
```

---

### Task 3: Add Versioned Local History and Draft Recovery

**Files:**
- Create: `creative-workbench/src/storage/localStore.ts`
- Create: `creative-workbench/src/storage/localStore.test.ts`
- Modify: `creative-workbench/src/domain/types.ts`

**Interfaces:**
- Consumes: `TextWorkflowKind`, `Platform`, `TextResult`
- Produces: `loadState`, `saveState`, `upsertHistory`, `deleteHistory`, `restoreHistory`

- [ ] **Step 1: Add persistence types**

```ts
export interface HistoryEntry {
  id: string;
  kind: TextWorkflowKind | "image-resize";
  title: string;
  input: Record<string, string>;
  result?: TextResult;
  imageSettings?: { width: number; height: number; mode: ResizeMode; format: ImageFormat };
  createdAt: string;
  updatedAt: string;
}

export interface PersistedState {
  version: 1;
  history: HistoryEntry[];
  drafts: Partial<Record<TextWorkflowKind, Record<string, string>>>;
}
```

- [ ] **Step 2: Write failing storage tests**

Test an empty store, save/load round-trip, replacement by matching `id`, deletion with a returned snapshot for undo, and a simulated `localStorage.setItem` failure returning `{ ok: false, message: "历史记录无法保存" }` without throwing.

- [ ] **Step 3: Verify the tests fail**

Run: `cd creative-workbench; npm test -- src/storage/localStore.test.ts`

Expected: FAIL because `localStore.ts` does not exist.

- [ ] **Step 4: Implement the adapter**

Use the single key `creative-workbench:v1`. Parse defensively; invalid or non-version-1 data returns:

```ts
export const emptyState = (): PersistedState => ({
  version: 1,
  history: [],
  drafts: {}
});
```

Keep entries sorted by `updatedAt` descending. Do not include image binary data or object URLs.

- [ ] **Step 5: Verify storage**

Run: `cd creative-workbench; npm test -- src/storage/localStore.test.ts`

Expected: all storage tests pass.

- [ ] **Step 6: Commit**

```powershell
git add creative-workbench/src/domain/types.ts creative-workbench/src/storage
git commit -m "feat: persist drafts and history locally"
```

---

### Task 4: Build the Shared Text Workflow Interface

**Files:**
- Create: `creative-workbench/src/components/TextWorkflow.tsx`
- Create: `creative-workbench/src/components/TextWorkflow.test.tsx`
- Create: `creative-workbench/src/components/StatusToast.tsx`
- Modify: `creative-workbench/src/App.tsx`
- Modify: `creative-workbench/src/styles.css`

**Interfaces:**
- Consumes: template functions and persistence functions from Tasks 2 and 3
- Produces: a reusable UI for `image-prompt`, `video-script`, and `copy-rewrite`

- [ ] **Step 1: Write failing UI tests**

Render each workflow configuration. Verify required-field feedback, universal-master generation, one selected platform conversion, copy feedback, draft persistence, and that converting a platform does not replace the master.

```tsx
it("creates a master before converting a platform", async () => {
  render(<TextWorkflow kind="image-prompt" />);
  await userEvent.type(screen.getByLabelText("主体"), "秋季仿真花");
  await userEvent.type(screen.getByLabelText("场景"), "门廊");
  await userEvent.click(screen.getByRole("button", { name: "生成通用母版" }));
  expect(screen.getByRole("heading", { name: "通用母版" })).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "转换为即梦 / 豆包" }));
  expect(screen.getByRole("heading", { name: "即梦 / 豆包版本" })).toBeInTheDocument();
});
```

- [ ] **Step 2: Verify the tests fail**

Run: `cd creative-workbench; npm test -- src/components/TextWorkflow.test.tsx`

Expected: FAIL because `TextWorkflow` does not exist.

- [ ] **Step 3: Implement field configurations**

Keep one explicit configuration object per workflow. Image fields match Section 7.1 of the spec; video fields match Section 7.2; copy rewrite contains original text, one rewrite mode select, target platform, and extra requirements. Only subject plus scene, theme plus duration, and original text plus rewrite mode are required respectively.

- [ ] **Step 4: Implement results and persistence**

On master generation, create a `HistoryEntry` using `crypto.randomUUID()`. Platform conversion updates the same entry. Save a draft on field changes with a 300 ms debounce. Copy uses `navigator.clipboard.writeText` and displays `已复制`.

- [ ] **Step 5: Verify text workflows**

Run: `cd creative-workbench; npm test -- src/components/TextWorkflow.test.tsx; npm run build`

Expected: UI tests pass and the production build succeeds.

- [ ] **Step 6: Commit**

```powershell
git add creative-workbench/src
git commit -m "feat: add shared text workflow UI"
```

---

### Task 5: Implement Image Resize Geometry and Validation

**Files:**
- Create: `creative-workbench/src/domain/imageResize.ts`
- Create: `creative-workbench/src/domain/imageResize.test.ts`
- Modify: `creative-workbench/src/domain/types.ts`

**Interfaces:**
- Consumes: source size, target size, and `ResizeMode`
- Produces: `validateResizeInput(input)` and `calculateResizePlan(input)`

- [ ] **Step 1: Define resize types**

```ts
export interface ResizeInput {
  sourceWidth: number;
  sourceHeight: number;
  targetWidth: number;
  targetHeight: number;
  mode: ResizeMode;
}

export interface ResizePlan {
  source: { x: number; y: number; width: number; height: number };
  destination: { x: number; y: number; width: number; height: number };
}
```

- [ ] **Step 2: Write failing geometry tests**

Cover a 1600×900 source into 1000×1000 for all three modes. Assert contain produces a centered 1000×562.5 destination, cover crops the horizontal source to 900×900, and stretch uses the full source and full destination. Reject zero, fractional, and dimensions above 12000 pixels.

- [ ] **Step 3: Verify the tests fail**

Run: `cd creative-workbench; npm test -- src/domain/imageResize.test.ts`

Expected: FAIL because resize functions are undefined.

- [ ] **Step 4: Implement minimal geometry**

Use `Math.min(targetWidth/sourceWidth, targetHeight/sourceHeight)` for contain and `Math.max(...)` for cover. For cover, calculate the centered source crop before drawing. Return a stable Chinese validation message for each invalid dimension.

- [ ] **Step 5: Verify resize calculations**

Run: `cd creative-workbench; npm test -- src/domain/imageResize.test.ts`

Expected: all geometry and validation tests pass.

- [ ] **Step 6: Commit**

```powershell
git add creative-workbench/src/domain
git commit -m "feat: calculate image resize plans"
```

---

### Task 6: Build the Local Image Resize Interface

**Files:**
- Create: `creative-workbench/src/components/ImageResize.tsx`
- Create: `creative-workbench/src/components/ImageResize.test.tsx`
- Modify: `creative-workbench/src/App.tsx`
- Modify: `creative-workbench/src/styles.css`

**Interfaces:**
- Consumes: Task 5 resize plan and Task 3 history settings
- Produces: local image preview and JPG, PNG, or WebP download

- [ ] **Step 1: Write failing component tests**

Verify unsupported MIME rejection, invalid width feedback, mode selection, and that a valid file invokes `canvas.toBlob` with the selected MIME type. Mock `URL.createObjectURL`, `Image`, canvas context, and `toBlob`; assert no source file or object URL appears in the saved history object.

- [ ] **Step 2: Verify the tests fail**

Run: `cd creative-workbench; npm test -- src/components/ImageResize.test.tsx`

Expected: FAIL because the component does not exist.

- [ ] **Step 3: Implement file and preview handling**

Accept `image/jpeg,image/png,image/webp`. Reject files above 25 MB before decoding. Revoke the previous object URL when replacing a file or unmounting. Provide preset ratios plus integer width and height inputs.

- [ ] **Step 4: Implement Canvas export**

Set `canvas.width` and `canvas.height` to validated target dimensions, fill contain-mode background with a user-selectable white or transparent background, call `drawImage` with the calculated source and destination rectangles, then download the blob as `creative-workbench-{width}x{height}.{extension}`.

- [ ] **Step 5: Verify image UI**

Run: `cd creative-workbench; npm test -- src/components/ImageResize.test.tsx; npm run build`

Expected: component tests pass and production build succeeds.

- [ ] **Step 6: Commit**

```powershell
git add creative-workbench/src
git commit -m "feat: add local image resizing"
```

---

### Task 7: Implement Searchable History with Delete Undo

**Files:**
- Create: `creative-workbench/src/components/History.tsx`
- Create: `creative-workbench/src/components/History.test.tsx`
- Modify: `creative-workbench/src/App.tsx`
- Modify: `creative-workbench/src/styles.css`

**Interfaces:**
- Consumes: `HistoryEntry` and storage operations from Task 3
- Produces: filtering, search, reopen callback, delete confirmation, and five-second undo

- [ ] **Step 1: Write failing history tests**

Create fixtures from two workflows. Verify newest-first order, workflow filtering, case-insensitive title/input search, reopen callback, confirmation before delete, and undo restoring the exact entry.

- [ ] **Step 2: Verify the tests fail**

Run: `cd creative-workbench; npm test -- src/components/History.test.tsx`

Expected: FAIL because `History` does not exist.

- [ ] **Step 3: Implement history browsing**

Use derived arrays with `filter` and `sort`; do not copy filtered state. Search over `title` and `Object.values(input).join(" ")`. Reopen navigates to the original workflow and repopulates its form and result.

- [ ] **Step 4: Implement delete and undo**

Use the native `<dialog>` element for confirmation. Keep the deleted entry in component state for five seconds; `撤销` calls `restoreHistory`. Do not permanently remove until the storage write succeeds.

- [ ] **Step 5: Verify history behavior**

Run: `cd creative-workbench; npm test -- src/components/History.test.tsx`

Expected: all history tests pass.

- [ ] **Step 6: Commit**

```powershell
git add creative-workbench/src
git commit -m "feat: add searchable local history"
```

---

### Task 8: Integration, Accessibility, Offline Build, and Browser Verification

**Files:**
- Modify: `creative-workbench/src/App.tsx`
- Modify: `creative-workbench/src/styles.css`
- Create: `creative-workbench/src/App.integration.test.tsx`
- Create: `creative-workbench/README.md`

**Interfaces:**
- Consumes: every prior component and domain interface
- Produces: the complete first release and operator instructions

- [ ] **Step 1: Write a failing integration test**

Exercise navigation from image prompt to history and back, verify a saved result reopens, and verify draft restoration after unmount/remount. Add accessible-name assertions for every input and button.

- [ ] **Step 2: Verify the integration test fails**

Run: `cd creative-workbench; npm test -- src/App.integration.test.tsx`

Expected: FAIL until App wires persisted state and reopen navigation across components.

- [ ] **Step 3: Complete app wiring and accessibility**

Wire all five destinations in `App.tsx`. Ensure each field has a visible `<label>`, status feedback uses `role="status"`, validation uses `role="alert"`, keyboard focus is visible, and color contrast remains readable in the editorial palette.

- [ ] **Step 4: Add operator documentation**

Document these exact commands in `README.md`:

```powershell
npm install
npm run dev
npm test
npm run build
npx vite preview
```

Explain that `npm run build` creates static files in `dist/`, all history is browser-local, clearing site data removes it, and source image files are never saved.

- [ ] **Step 5: Run the full automated verification**

Run: `cd creative-workbench; npm test; npm run build`

Expected: all tests pass and a production `dist/` directory is created.

- [ ] **Step 6: Run the narrow manual browser checks**

Run: `cd creative-workbench; npx vite preview`

In current desktop Chrome and Edge:

1. Complete each of the three text workflows.
2. Convert one master into all three platform variants.
3. Refresh and confirm history plus unfinished draft persistence.
4. Resize one landscape image with contain, cover, and stretch.
5. Switch DevTools to offline mode and repeat navigation, template generation, history access, and image resize.
6. Resize the viewport below 760 px and confirm navigation and all primary actions remain reachable.

Expected: every step completes without network requests or lost text input.

- [ ] **Step 7: Commit**

```powershell
git add creative-workbench
git commit -m "feat: complete offline creative workbench"
```
