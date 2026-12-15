# Resolve v3

1. **Research and thesis — complete**
2. Design system and UI — in progress, see review/phase2-plan.md
3. Animation — pending
4. Tests, Docker and Lighthouse verification — pending
5. Launch film — pending

## Phase 1 · 2026-12-15

Started clean from `v2-polish` at `57d0596` on `v3-art-direction`. The comparison worktree `../resolve-v1` is detached at `f1abf24d2ce9c53da0445a07bf98ca0811c627ef`. This audit commit left the v1 frontend intact. Its child `932ca2a` replaced the landing page. Keep the comparison worktree unchanged.

- Recorded [standing rules](AGENTS.md) and [50 references](review/inspiration.md) in ten batches. Eight reference captures remain untracked in `review/inspiration/`.
- [Compared both versions](review/why-v1-won.md) at 360 and 1280, light and dark, home and app. Local [contact sheet](review/ab/contact-sheet.png) and measurements stay untracked. Both loopback servers stopped. The healthy Docker service on 8000 was left alone. Disposable seeds remain in `/tmp/resolve-v1-ab.db` and `/tmp/resolve-v3.db`.
- Selected [The Proof Mark](review/design-thesis.md). Restore v1’s big headline, visible local promise, direct workspace entry and early demo. Keep v2’s real evidence, complete dark theme, review tools and all capabilities. A check confirms a cited source only when a valid line and verification are both present. A decision may still be proposed or reversed.
- Documentation only. No UI edits, new dependencies, production data access, film work or pushes. Phase 4 verification remains separate.

## Phase 2 handoff

Read the rules and thesis first. Start with static typography, spacing, ink and the labeled Launch review example. Preserve the dashboard list and the queue shortcut alongside the decision log. Test both widths and themes, including wrapped quotes, missing owners and missing sources. Record bundled asset licenses in `THIRD_PARTY.md` when implementing. Leave motion implementation to Phase 3.

## Phase 2 · first pass

Shared static system, proof of line 03, manual demo, queue above the log, validated references and an opt-in component reference are in place. Run the development server with `RESOLVE_DEV=1` for /design. See [first pass](review/ui-pass-1.md). Next, refine phone typography and the proof, recheck flows, measure contrast and verify an isolated Docker build.
