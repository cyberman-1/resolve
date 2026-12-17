# Resolve v3

1. **Research and thesis — complete**
2. **Design system and UI — complete**
3. **Revised art direction and motion — complete**
4. **Proof and Phase 4b audit — complete**
5. **Launch film — complete**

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

## Original Phase 3 · 2026-12-15

Completed on `v3-art-direction`. See the [plan](review/phase3-plan.md), [measurements](review/phase3-metrics.md), [first](review/motion-pass-1.md), [second](review/motion-pass-2.md) and [third](review/motion-pass-3.md) motion reviews and [two](review/motion-pass-4.md) [follow-ups](review/motion-pass-5.md). All five inspected sheets, raw captures, traces and reports remain ignored.

- Used native SVG, scroll timelines, Web Animations, a sampled spring and View Transitions. No new library. The sample works offline. The comparison scrolls fixed pages and the process drawings follow ordinary scrolling. Job marks react only to reported changes. Saved references retain their validity checks. Only the old page is covered by the theme wipe so incoming controls remain live.
- Fixed hover interception, crossing archive titles, duplicate transition names, a misplaced rolling digit, a jumping upload form and a 5 px folio shift. Deferred three secondary views after the first app performance score of 97.
- 34 pytest passes at every commit. Playwright flows passed. Zero violations across 44 axe scans. Lighthouse performance 99 and 98, all other categories 100. CLS 0 on both routes at both CPU settings. Normal lab INP 40 and 48 ms. The final app first paint was slower than Phase 2. Some frames dropped and throttled traces contained long tasks. No physical-device guarantee, live inference or webhook delivery.
- The development server stopped. Its console included unattributed ASGI errors. Six settled container routes and the container log were clean. The healthy isolated Compose service remains at [localhost port 8713](http://127.0.0.1:8713/) with container-local seeded data. The original service on 8000 was left alone.

## Phase 3 revision · 2026-12-15

The [difference audit](review/difference-audit.md) scored the previous composition 2/10 against v1 and the revised build 8.5/10. The [final sheet](review/difference/gate.jpg) includes blurred silhouettes, both themes and both routes at 390 and 1280. The score is my visual assessment.

The printed cover, single-record reveal, scroll spine, ink privacy band and dated ledger are implemented. [Review one](review/pass-1.md) found a clipped counter, tight phone lettering and a disconnected draw-on path. The next pass checked these corrections and the stamp impact.

[Pass two](review/pass-2.md) improved mobile type and the rolling counter. [Pass three](review/pass-3.md) isolated a one-frame blank during sorting and a throttled headline shift. The archive now moves opaque rows from their measured positions, and only the final word varies its Fraunces axes. [Pass four](review/pass-4.md) verified both fixes.

[Final measurements](review/phase3-metrics.md) at fe0c453. Four visual passes. 34 tests passed, Playwright flows passed, 176 axe scans with zero violations. Lighthouse 99 home and 98 app, other scores 100. CLS zero on the final normal and 4× traces. Raw app first paint was slower than Phase 2. Dropped frames remain. An isolated Lighthouse probe reproduced the server warning on canceled mark.svg requests. No live inference or webhook delivery.

Rebuilt the isolated Compose project, seeded it and verified the served UI. It remains healthy at [127.0.0.1 port 8713](http://127.0.0.1:8713/). The original service on 8000 was untouched. Local test servers stopped. No pushes, added dependencies or tracked captures.

## Phase 4 handoff

Run `/new` before Phase 4. Use the disposable seed and repeat verification with attention to first paint, frame drops, rapid route changes and canceled asset requests. The launch film remains in Phase 5.

## How it works correction · complete

[Baseline audit](review/howitworks-pass-1.md) reproduced the disconnected margin, simultaneous subpath draws and unchanging knot in both themes at 1440 and 390. [Pass two](review/howitworks-pass-2.md) caught faint text, sliding dividers and a drifting stamp. [Pass three](review/howitworks-pass-3.md) confirmed the anchor and identified repeated SVG layout.

[Final review](review/howitworks-pass-4.md) covers UI commit `5382e05` and the smaller response in `9f0d56b`. Native sticky scrolling now unwinds the transcript, carries one line under the source and stamps solid checks after the rules finish. Aligned outer layers removed the recurring layout work. Reduced motion, unsupported timelines and short screens get the completed drawing. The four final sheets and both traces stay untracked.

All 100 pairs matched within the section. The 4× traces had zero CLS, no long scrolling tasks, 96/80ms lab keyboard INP at 1440/390 and 26 partial frame updates. The reported duplicate rate remains unconfirmed. 34 pytest tests and Playwright passed. All 56 axe checks found zero violations. Lighthouse scored 99/100/100/100 on the homepage, with a median 912ms FCP and 2112ms LCP. The isolated container serves the fixed build at [127.0.0.1 port 8713](http://127.0.0.1:8713/). Phase 4 remains separate.

## Phase 4 · 2026-12-16

[Ledger](review/phase4-ledger.md). Working on a fresh clone of v3-art-direction because the initial working directory was the detached v1 comparison. No writes to that worktree. Sealed evaluation cases at 0082bfa. Each section runs the full Python suite.
- 1. Native and container installation exercised on alternate ports. Added DB health probe, digest pin and tested resource limits. Fixed a stale webhook preview that could send unseen changes. No built-in secure erasure.
- 2. [Privacy experiment](review/privacy-proof.md) passed on OrbStack using a network-disabled container with a restricted host relay.
- 3. v1/v2 migration and offline restore, concurrent uploads and four SIGKILL recoveries passed. Added revision checks for conflicting tab reviews.
- 4. Measured 7B and 9B through Docker. Addressed injection, invalid generations and cooperative cancellation. Both models repeated after the changes.
- 5. [Evaluation](review/phase4-eval.md) held-out precision 60%, recall 75%, every emission flagged. Inference frozen. No held-out tuning.
- 6. Bounded streamed requests and escaped report fields. Added timestamped HMAC and receiver replay example, tested retries and Settings against loopback.
- 7. Windowed long transcripts after measuring slow DOM work. 10k lines exercised with fixed replies and a separate 42-minute real 7B run.
- 8. Cross-engine journey passed at all 24 combinations. Addressed WebKit focus and text rendering, zoom overflow and screenshot CSP interference. Full suites repeated at the gate.
- 9. [Claims audit](review/claims-audit.md) links the landing page, FAQ, comparison, setup and release claims to evidence or corrections.
- 10. Three green 74-test runs on the final suite, 92% backend statement coverage. Patched film semver lock, recorded pip limitation and ignored take.json prerequisite. No bundled capture added.
- 11. Second clone, privacy rerun and all twelve main browser suites passed. A slow run exposed transient stamp contrast and a fixed-delay fallback assertion.
- 11 continued. Isolated Ollama shutdown, cancellation, 60 rapid navigations, full browser reruns and contrast regression checked.
- 11 continued. Concurrent long analysis exposed dashboard date formatting costs. Reused one calendar formatter and one local date per list pass. Lighthouse recovered to 99/98 both under load and idle.
- 11 continued. Trimmed the runtime to 210,992,083 bytes. No known Python package findings on the installed list. A fresh installation verified qwen2.5-coder:7b as the available default in native and Compose modes.
- 11 continued. Extra axe coverage caught invalid progress semantics, low contrast during undo, mobile target obstruction and a keyboard-inaccessible report preview. Fixed them. All 20 additional state checks passed.
- 11. [Film gate and limits](review/phase4-report.md). GO for the reviewed example and local workflow. No accuracy or universal privacy claims. Keep raw evidence under ignored review/logs. Start Phase 5 in a new session. The clean film project needs its generated take.json. Leave the license and public destinations open until the owner decides.

## Phase 4b · 2026-12-16

- [Pre-change audit](review/phase4-ledger.md#phase-4b-pre-change-audit) replayed five evenly spaced rows. Timings and heap changed. The sealed file predates Phase 4 prompts but follows earlier tuning. Treat historical and repeated held results as contaminated. [Small-sample audit](review/phase4-report.md#phase-4-evidence-and-small-sample-audit) records single-pass denominators. Next, profile the baseline and check evidence on development data only.
- Evidence checks and quarantine are in place. The dev-only consistency replay found no changed items across three archived runs. The additional ten examples live separately in eval/dev-v2.json. A full 10,000-line Docker profile is underway. Exact repeated caption windows shrink model input only.
- Kept the existing paper (#f3efe6), ink (#12110f), vermilion (#ff4a1c) and rust (#ad2e09) tokens with Fraunces headings, Geist text and Geist Mono source labels. The analysis layout reads [stage and part] → [cancel and open] → [recent draft excerpts]. A left-aligned ruled list keeps the same reading order on phones. Replaced the empty running placeholder as soon as excerpts arrive. Only a saved human check gets a tick.
- Site and [claims audit](review/claims-audit.md) now report the development replay, exact item denominators and workload including unsupported items. [Inference freeze](review/phase4-eval.md#phase-4b-freeze) at 9886ba4. No application or scoring changes planned after the held pass. The original polling log has stage intervals only. Raw instrumented profiles, browser logs and captures stay under ignored review directories.
- New [instrumented capacity runs](review/phase4-report.md#phase-4b-speed-and-progress) completed in 2,344.435 and 348.298 seconds. Both missed the pilot decision. Repeated captions dominate the fixture. All five Playwright flows passed in three engines, as did the matrix and browser regression checks. The fresh development pass is running.
- Final [results](review/phase4-report.md#phase-4b-extraction-results). Fresh development matched the replay. Unmatched items fell from 10/28 to 0/22. Two flags caught the sole scored error, with 11 more suggestions separately unsupported. The contaminated six-case pass ran once. One of six findings went unmatched and unflagged. Only 2/4 decisions and 3/6 tasks matched. Nine proposals were unsupported. No inference or scoring changes after the freeze.
- Final checks included 106 passing Python tests, 15 browser runs plus 24 matrix journeys, zero violations across the three recorded scan groups, a real cancellation with the saved report unchanged, and Docker privacy proof with no unexpected Python socket events. Lighthouse performance 98 on both routes loaded and idle. Test server stopped. No pushes. Phase 5 remains separate. Do not claim autonomous accuracy or general speed gains. A new independent evaluation is needed before making reliability claims.

## Phase 5 · 2026-12-17

- Locked [the brief](film/brief.md) and [shooting board](film/storyboard.md) before implementation. Reviewed sample and real model output get distinct shots. No absolute locality claim or external address. The root README has no literal CTA placeholder. Use its Docker section. Next, isolate Compose and validate the gestures.
- Isolated compose build healthy on 8765, disposable database in /tmp in the container, no host volume. Three full takes (1180, 486 and 412 CSS px) at 2.5× or 3×. Each real job returned no main decision and three unsupported items. The camera returns to an explicitly reviewed sample. All three runs verified 20 → 19 open, downloads, HTTP 204 and browser offline. Raw captures stay in out/line03. Next, compose and review.
- [Preview 1](review/film-pass-1.md) and [Preview 2](review/film-pass-2.md) reviewed. Reshot 110 plates per format so task completion and counter are both visible. Added a frame-count test, shortened the cut to 900 frames and softened the local synth. Next, check the revised preview before full-size delivery.
- [Preview 3](review/film-pass-3.md) corrected a shared crop mutation and truncated receipt. All nine editorial scores at least 8/10 on the corrected master proxy. Full-size renders and final decoded gates next.

- Delivered the 52-second master, 4:5 and 9:16 versions, 15-second cut, poster and six synthesized stems to ignored `out/`. [Verdict and command output](review/film-verdict.md) and [rebuild instructions](film/README.md). All four encoded movies meet frame, codec, audio and black-frame targets. Intentional reading holds are detailed in the verdict. The tracked camera metadata matched the actual take on regeneration. A clean archive of the film source installed offline and type-checked. Three film tests and 106 Python tests passed. The film Docker project and Studio session were shut down.
- All five phases complete locally. No push. The owner still needs to settle licensing, a public URL and the final CTA. The Docker pointer is temporary. Revisit the isolated end card when a real package exists. Keep reliability claims out until independent evaluation.
