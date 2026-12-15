# Resolve: standing rules

- **Product** — Resolve, Private Meeting Decisions & Action Tracker. “Meetings end. Decisions stay.”
- **Brand** — Editorial newsprint paper in light mode, deep midnight ink in dark. Use bundled Fraunces, Geist and Geist Mono in `frontend/assets/fonts/`, one vermilion orange accent and the checkmark SVG mark. Ban purple or blue glow, neon, glassmorphism blobs, sparkle “AI” icons, gradient meshes, stock robot art and generic SaaS templates.
- **Local only** — 100% local, zero cloud. No CDNs, remote fonts, analytics or runtime network calls. Vendor every library, font and texture locally and record its license in `THIRD_PARTY.md`.
- **Taste** — The owner prefers v1. Judge UI work against v1 and the research in `review/`. Preserve all v2 capabilities, including evidence links, review flags, the decision log, search, command palette, exports, signed webhooks and model selection.
- **Safety** — Work only on `v3-art-direction`. Never push, force-push or rewrite history. Make small logical commits. Use a disposable DB with `RESOLVE_DB=/tmp/resolve-v3.db` and `seed_data.py`. Never touch real data. Keep generated media, captures and `node_modules` untracked.
- **Quality** — All existing pytest tests must pass at every commit. Test new features. Meet WCAG AA, support keyboard operation, honor `prefers-reduced-motion` and prevent layout shift. Never stub or fake behavior in the UI or film.
- **Honesty** — Report only what you ran or measured. Never invent scores, metrics, URLs or sources.
- **Context** — Write findings to `review/` as you go. Keep `PROGRESS.md` current with phase, decisions, completed work and next steps. Inspect contact sheets or a few key frames. Keep large outputs out of chat.
- **Later phases** — Use $frontend-design, $product-launch-video, $demo-video and the relevant $remotion-* skills. Capture deterministically in Playwright at true 60 fps, one step per frame. Never record in real time.
