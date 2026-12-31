# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

「相模野基線」— a map piece in 14 scenes: the 5.2km baseline measured in 1882 grows through three rhombi (14.4 → 36.9 → 76.1km), reaches Tokyo, then spreads into the nationwide triangulation network. It is treated as a **work (作品)**: looking good matters more than traffic. Do not add pages or features for search.

The viewer sets the pace. Each scene explains one idea with concrete material (historical documents, the author's own photos), animates once, then **stops until the viewer presses 次へ**. Do not make scenes advance on their own.

Vanilla TypeScript + Vite + MapLibre GL v6. No framework. The 2025 React version is kept at git tag `archive/2025-react`; do not build on it.

## Commands

- `npm run dev` / `npm run build` / `npm run preview`
- `npm test` (Vitest), `npm run lint`, `npm run typecheck`
- `npm run deploy -- --dry-run` / `npm run deploy` / `npm run deploy -- --rollback` publish to https://creco.net/sagamino-kisen/. Deploy only when the author says so.

`public/.htaccess` holds the Content-Security-Policy and cache rules for this folder. A new outside host (tiles, images) must be added there, or it is blocked in production only. Keep `RewriteEngine` out of it, or the blog's www redirect above stops applying. This repository is public: keep server account names out of it.

## Architecture

- `src/timeline.ts` is the heart: `frameAt(t, size)` is a **pure function** from seconds to everything on the map (camera, lines, rods, points, angles, year). Never add animation state elsewhere. A scene is a time range; its last frame must equal the next scene's first frame (tested).
- `src/story.ts` holds the text and the order of figures per scene; `src/pictures.ts` the images with captions and credits; `src/figures.ts` the drawn figures and tables; `src/guide.ts` renders them.
- `src/player.ts`: `createLoop` guarantees at most one scheduled frame. The old version stacked loops, so keep its tests.
- `src/main.ts` moves the map with `jumpTo`, then `src/overlay.ts` draws on a canvas in the map's `render` event so both stay in sync. The current scene index lives here because a boundary time belongs to two scenes.
- `stageOf(size)` is the part of the screen the panel does not cover. Keep cameras and labels inside it.
- `src/map.ts` layers: night terrain, then 迅速測図 (1880s map, darkened), then today's map. The 迅速測図 server is a shared one run by an individual: keep `bounds` and `maxzoom` tight.
- Colours live in `src/theme.ts` and are mirrored in `src/style.css`.

## Facts

Every number or date shown needs a source listed in the 出典と注記 dialog (`index.html`) and README. Prefer the primary documents linked there over secondary pages.

- Lengths other than the baseline, and all angles, are computed from present-day coordinates — do not present them as 1882 observations.
- The network must keep the note that it is not GSI's 「一等三角網図」.
- The order of *calculation* (first → second → third 増大) is documented; the order people *travelled* differed. The `order` scene says so; keep the two apart.
- No photo of the 1882 work has been found. The one in the `lay` scene is from 1910 and must say so.
- National Diet Library images are loaded straight from its IIIF server and must keep the 「国立国会図書館ウェブサイトから転載」 credit. The server only supports rotation 0, so rotate with CSS.
- Photos in `public/photos/` must have no EXIF, faces or private details, and carry the same creco.net watermark as the blog; generate them with `scripts/build-photos.py`.

## Checking visually

Check both 1440×900 and 390×844. Open `#scene-id` (for example `#lay`) to start from a scene; to see a scene's final frame at once, open the next scene and press ←. 404s for `dem_png` tiles are open sea and expected.
