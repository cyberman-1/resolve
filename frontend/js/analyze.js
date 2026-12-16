import {
  $,
  api,
  esc,
  icon,
  header,
  state,
  toast,
  link,
  newButton,
  providerHelp,
} from "./api.js";
import { picker } from "./filters.js";
export const active = (j) => ["queued", "running"].includes(j?.state);
// Jobs have no timestamp. Measure from submission or the first observed poll.
const started = new Map();
export function trackJobs(jobs) {
  for (const job of jobs) {
    if (!active(job)) started.delete(job.meeting_id);
    else if (!started.has(job.meeting_id))
      started.set(job.meeting_id, Date.now());
  }
}
function tick() {
  const el = $("#elapsed");
  if (!el) return;
  const time = started.get(Number(el.dataset.meeting));
  if (!time) return;
  const seconds = Math.floor((Date.now() - time) / 1000);
  el.textContent = [Math.floor(seconds / 60), seconds % 60]
    .map((v) => String(v).padStart(2, "0"))
    .join(":");
}
setInterval(tick, 1000);
export async function start(id) {
  const s = state.status;
  if (s.remote)
    throw Error("Set a local provider in the server configuration.");
  await api(
    "ai/jobs/" +
      id +
      (s.selected ? "?model=" + encodeURIComponent(s.selected) : ""),
    "POST",
  );
  started.set(id, Date.now());
  state.started = id;
  location.hash = "/analyze/" + id;
  return true;
}
export function analyze(main, id) {
  const meetings = [...state.meetings].sort(
    (a, b) => a.has_summary - b.has_summary,
  );
  const m = meetings.find((x) => x.id === Number(id)) || meetings[0];
  main.innerHTML = header(
    "Analyze",
    newButton,
    `${meetings.filter((x) => !x.has_summary).length} pending · ${state.status.label}`,
  );
  if (!m) {
    main.innerHTML +=
      '<section class="empty"><h2>No transcripts yet</h2><p>Save a transcript before running analysis.</p><a class="secondary" href="#/upload/sample">Try a sample transcript</a></section>';
    return;
  }
  main.innerHTML += `<div id="picker"></div><div class="split"><section><div class="bar"><h2>Transcripts</h2></div>${meetings.map((x) => `<a class="line ${x === m ? "selected" : ""}" href="#/analyze/${x.id}"><div>${esc(x.title)}<small>${x.has_summary ? "Analyzed" : "Pending"} · ${x.word_count} words</small></div></a>`).join("")}</section>
 <section class="sheet"><h2>${esc(m.title)}</h2><p><code>${m.word_count} words</code></p>
 <div class="pipeline">
 <div class="bar"><code>${esc(state.status.model)} · ${esc(state.status.host)}</code><code id="elapsed" data-meeting="${m.id}" title="Elapsed time observed in this tab" hidden>00:00</code></div>
 <div id="steps" role="group" aria-label="Analysis progress"></div></div>
 <div id="analysis-note"></div><div data-provider>${providerHelp()}</div>
 <div class="controls"><button class="secondary" id="cancel-analysis" hidden>Cancel analysis</button><button class="primary" id="run">${icon("Analyze")}${m.has_summary ? "Analyze again" : "Analyze"}</button><a href="${link(m.id)}">Open meeting</a></div>
 <div id="draft" hidden>
   <div class="bar"><h3>Draft excerpts</h3><code id="completed"></code></div>
   <progress aria-label="Completed analysis parts" hidden></progress>
   <ol id="excerpts"></ol>
   <div class="skeleton" aria-hidden="true" hidden></div>
 </div></section></div>`;
  picker(
    $("#picker"),
    "Transcript",
    meetings.map((x) => [x.id, x.title]),
    m.id,
    (id) => (location.hash = "/analyze/" + id),
  );
  const run = $("#run");
  const cancel = $("#cancel-analysis");
  let stopping = false;
  cancel.onclick = async () => {
    if (stopping || !running) return;
    stopping = true;
    cancel.setAttribute("aria-disabled", "true");
    cancel.textContent = "Stopping…";
    try {
      const result = await api("ai/jobs/" + m.id, "DELETE");
      if (cancel.isConnected && running)
        $("#announcer").textContent = result.message;
    } catch (error) {
      stopping = false;
      if (cancel.isConnected) {
        update();
        toast(error.message);
      }
    }
  };
  let running = state.started === m.id;
  state.started = null;
  let lastEntry;
  function update() {
    const job = state.jobs.find((j) => j.meeting_id === m.id);
    if (running && job?.state === "complete") {
      $("#announcer").textContent = "Tracker complete. Analysis complete.";
      toast("Analysis complete");
      location.hash = link(m.id);
      return;
    }
    const lastFocus = document.activeElement === cancel;
    running = active(job);
    run.disabled = run.hidden = running;
    if (!running) stopping = false;
    const pending = stopping || job?.cancelling;
    cancel.hidden = !running;
    cancel.setAttribute("aria-disabled", String(!!pending));
    cancel.textContent = pending ? "Stopping…" : "Cancel analysis";
    const names = ["Reader", "Analyst", "Tracker"],
      at = names.indexOf(job?.stage);
    const failed = job?.state === "failed";
    const cancelled = failed && job.error?.startsWith("Analysis cancelled");
    $("#elapsed").hidden = !running;
    $("#draft").hidden = !running || pending;
    const previews = running && !pending ? job?.previews || [] : [];
    $(".skeleton").hidden = !running || !!previews.length;
    const meter = $("#draft progress");
    meter.hidden = !running || !job?.total;
    $("#completed").textContent = "";
    if (!meter.hidden) {
      meter.max = job.total;
      meter.value = job.completed;
      $("#completed").textContent = job.completed + " of " + job.total + " parts done";
    }
    $("#excerpts").innerHTML = previews.slice().reverse().map((p) =>
      `<li><small>${esc(p.stage)} · Part ${esc(p.number)}</small><p>${esc(p.text || "No excerpt for this part.")}</p></li>`,
    ).join("");
    tick();
    const status = pending
      ? "Stopping analysis"
      : job?.state === "queued"
        ? "Queued for analysis"
        : running
          ? `${job.stage} processing part ${job.progress}`
          : failed
            ? (cancelled ? "Analysis cancelled" : "Analysis failed")
            : "";
    if (lastEntry !== status) {
      $("#announcer").textContent = status;
      $("#steps").innerHTML = names
        .map((name, i) => {
          const done =
            job?.state === "complete" || (!job && m.has_summary) || i < at;
          const current = i === at && running;
          const detail = done
            ? "Complete"
            : current
              ? "Part " + esc(job.progress)
              : failed && i === at
                ? (cancelled ? "Stopped" : "Failed")
                : ["Read transcript", "Find decisions", "Assign tasks"][i];
          return `<div class="step ${done ? "success" : current ? "selected" : ""}" ${current ? 'aria-current="step"' : ""}><b>${done ? icon("check") : i + 1}</b><div>${name}<small>${detail}</small></div></div>`;
        })
        .join("");
      lastEntry = status;
    }
    $("#analysis-note").innerHTML = cancelled
      ? '<p role="status">Analysis cancelled. Your saved meeting is unchanged.</p>'
      : failed
        ? `<p role="alert" class="danger">Analysis stopped. <code>${esc(job.error)}</code></p>`
        : running
          ? pending
            ? "Waiting for the current model response to stop."
            : "You can leave this page. Drafts update as parts finish and may change before saving."
          : m.has_summary
            ? "Running again replaces the summary and decisions. Existing tasks are kept."
            : "";
    run.innerHTML =
      icon("Analyze") +
      (failed
        ? "Retry analysis"
        : running
          ? "Analyzing…"
          : m.has_summary
            ? "Analyze again"
            : "Analyze");
    if (cancelled && lastFocus) run.focus({ preventScroll: true });
  }
  run.onclick = async () => {
    run.disabled = true;
    stopping = false;
    try {
      if ((await start(m.id)) && run.isConnected) {
        running = true;
        state.jobs = await api("ai/jobs");
        if (run.isConnected) update();
      }
    } catch (e) {
      if (run.isConnected) {
        $("#analysis-note").innerHTML =
          `<p role="alert">Couldn’t start analysis. <code>${esc(e.message)}</code></p>`;
        run.textContent = "Retry analysis";
      }
      toast(e.message);
    } finally {
      run.disabled = running;
    }
  };
  update();
  return update;
}
