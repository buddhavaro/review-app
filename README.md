# Proofly — Online Proofing & Approval

A Ziflow-style review and approval app for creative work: upload an asset, route it
through multi-stage review workflows, annotate it on a zoomable canvas, discuss in
threaded comments, submit decisions, and iterate with versions until it's approved.

Runs entirely in the browser (React + Vite, no backend) with localStorage persistence,
and ships with seeded demo data so the full workflow is explorable immediately.

## Quick start

```bash
npm install
npm run dev        # open the printed URL (default http://localhost:5173)
```

Other commands:

```bash
npm test           # 47 unit + integration tests (vitest, jsdom)
npm run lint       # eslint (react hooks/compiler rules)
npm run build      # production build into dist/
npm run preview    # serve the production build
```

## The workflow (mirrors Ziflow)

1. **Create a proof** — upload an image or video, name it, file it in a folder.
2. **Build the review workflow** — any number of sequential stages
   (e.g. *Creative review → Brand & legal sign-off*), each with its own
   reviewers and optional deadline. Stage 1 starts immediately.
3. **Review & annotate** — reviewers drop pins, boxes, arrows and freehand
   drawings on the asset; every annotation starts a comment thread with
   replies, @mentions and resolve/reopen. Video proofs get time-coded comments.
4. **Decide** — each reviewer submits one of the four decisions:
   - **Approved**
   - **Approved with changes**
   - **Changes required**
   - **Not relevant**
5. **Stage rollup (Ziflow's rules)** — a stage completes when everyone has
   decided. Any *Changes required* makes it the stage decision; otherwise
   *Approved with changes* beats *Approved*. A clean stage starts the next
   one automatically; *Changes required* pauses the workflow.
6. **New version** — uploading a version snapshots the old review results,
   resets all decisions and restarts the workflow from stage 1. Old versions
   stay browsable (read-only) and can be compared side by side.

## Touring the demo

- Use the **user switcher** (top-right, also inside the proof viewer) to act as
  any team member — that's how you play both sides of a review.
- *Summer Festival 2026 — Poster* is mid-workflow on v2: switch to **Emma Laurent**
  and submit the last decision to watch the proof go green.
- *Finly App — Launch Banner* shows the **Changes required** dead-end: upload any
  image as a new version to restart its review.
- The bell shows per-user **notifications** (stage started, decisions, mentions,
  replies, new versions).
- **Reset demo data** in the sidebar footer restores the seed state.

## Viewer shortcuts

| Key | Action |
| --- | ------ |
| `V` | Select / pan |
| `P` | Pin comment |
| `B` | Box |
| `A` | Arrow |
| `D` | Freehand draw |
| `F` | Fit to screen |
| `Esc` | Cancel draft / deselect |
| Mouse wheel | Zoom toward cursor |

## Architecture

```
src/
  types.ts              domain model (proofs, versions, stages, decisions, comments…)
  logic/workflow.ts     pure workflow engine: decision rollup, stage advancement,
                        proof status, permissions (fully unit-tested)
  store.tsx             reducer + React context + localStorage persistence;
                        emits activity events and per-user notifications
  data/                 seeded demo state with inline SVG assets
  router.ts             tiny hash router
  components/           Dashboard, NewProofModal (wizard), Viewer (canvas,
                        annotations, comments, workflow, activity), Compare,
                        People, Layout, ui primitives, toasts
```

Uploads are stored as data URLs (8 MB cap) so everything persists in
localStorage without a server. If storage quota is exceeded the app keeps
working in memory for the session.
