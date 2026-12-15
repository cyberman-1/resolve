# Resolve v3

1. **Research and thesis — complete**
2. **Design system and UI — complete**
3. **Animation — in progress** · [plan and QA inventory](review/phase3-plan.md)
4. Repeat verification after animation — pending
5. Launch film — pending

## Phase 1 · 2026-12-15

Started clean from `v2-polish` at `57d0596` on `v3-art-direction`. The comparison worktree `../resolve-v1` is detached at `f1abf24d2ce9c53da0445a07bf98ca0811c627ef`. This audit commit left the v1 frontend intact. Its child `932ca2a` replaced the landing page. Keep the comparison worktree unchanged.

- Recorded [standing rules](AGENTS.md) and [50 references](review/inspiration.md) in ten batches. Eight reference captures remain untracked in `review/inspiration/`.
- [Compared both versions](review/why-v1-won.md) at 360 and 1280, light and dark, home and app. Local [contact sheet](review/ab/contact-sheet.png) and measurements stay untracked. Both loopback servers stopped. The healthy Docker service on 8000 was left alone. Disposable seeds remain in `/tmp/resolve-v1-ab.db` and `/tmp/resolve-v3.db`.
- Selected [The Proof Mark](review/design-thesis.md). Restore v1’s big headline, visible local promise, direct workspace entry and early demo. Keep v2’s real evidence, complete dark theme, review tools and all capabilities. A check confirms a cited source only when a valid line and verification are both present. A decision may still be proposed or reversed.
- Documentation only. No UI edits, new dependencies, production data access, film work or pushes. Phase 4 verification remains separate.

## Phase 2 · 2026-12-15

Completed the static rebuild on `v3-art-direction`. See the [plan](review/phase2-plan.md), [pass one](review/ui-pass-1.md), [pass two and v1 comparison](review/ui-pass-2.md), [contrast](review/contrast.md), [asset licenses](THIRD_PARTY.md) and [measured results](review/phase2-metrics.md).

- Local type, paper grain and pen artwork carry Nina’s line 03 into the ledger. The hero leads with Open Resolve and Try the demo. The manual spread uses the reviewed Launch review sample. The Docker command is secondary. The existing bundled social PNG remains in use.
- The dashboard keeps the owner filter, action rows, queue shortcut and two visible decisions. Show all expands older decisions. Verification requires an in-range nonblank source and explicit confirmation. Review flags, decision status and task completion remain independent. Docker setup help names host.docker.internal.
- Run with `RESOLVE_DEV=1` for /design. The production build excludes the reference. Two sheets, JSON reports and browser output stay ignored. The original Docker service on 8000 remains unchanged. Verification used the disposable seed on 8712 and an isolated container on 8713. Both temporary services stopped.
- 34 pytest passes, Playwright flows green, 44 axe scans with zero violations. Lighthouse performance 99 and 98, all other categories 100, CLS 0 on both pages. TestClient still emits its dependency warning. No live inference or webhook delivery. The phone demo begins 36px later than v1, with source and command already visible. The first recent desktop meeting remains above the fold.

## Phase 3 handoff

Run `/new` before animation. Read the thesis and preserve the static final state. The thread, underline, verified check and entry live in `frontend/assets/img/proof.svg`. The timing and spring tokens are reserved for Phase 3. Keep focus and keyboard feedback immediate, honor reduced motion and recheck the layout and interaction suites after motion work. The launch film stays in Phase 5.

## Phase 3 · 2026-12-15

Implemented native motion on the landing page and in the workspace. First deterministic capture and 4× CPU checks completed. The workspace suite caught hover intercepting a check input. The decorative SVG now ignores pointer events and the desktop and phone rerun passed. Next, refine the archive sort and offline drawing, inspect two more sheets and measure instrumented runs.

Three refinement passes and two follow-up sheets inspected. The isolated Compose service built on 8713 and its container-local sample is available for inspection. A fifth trace caught 5 px of movement in the spread illustration. The top alignment is fixed and a final measurement is pending.
