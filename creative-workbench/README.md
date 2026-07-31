# Creative Workbench

An offline-first browser workbench for generating image prompts, short-video scripts, and copy rewrites, plus resizing images locally.

## Run locally

```powershell
npm install
npm run dev
npm test
npm run build
npx vite preview
```

`npm run build` creates the static production files in `dist/`. Use `npx vite preview` to serve that build locally.

All history and unfinished text drafts stay in the browser's local storage. Clearing this site's data removes that history and those drafts. Source image files are never saved: they are processed locally only for the current resize operation.
