import { highlight } from "../assets/js/ledger.js";
import { acknowledge } from "../assets/js/motion.js";
import { $, api, dialog, esc, day, icon, state, toast } from "./api.js";
import { tasks } from "./dashboard.js";
function download(m, format, label) {
  return `<a class="line download" download href="/api/meetings/${m.id}/download?format=${format}" aria-label=".${format} download ${label}">${icon("download")}<code>.${format}</code></a>`;
}
function exportsFor(m) {
  return `<div id="export" class="exports controls" role="group" aria-label="Export meeting">
    ${download(m, "md", "Markdown report")}
    ${download(m, "csv", "Action items")}
    ${download(m, "txt", "Plain text")}
    <button id="webhook" ${state.status.webhook ? "" : 'disabled title="Configure WEBHOOK_URL to enable delivery"'}>Webhook ${icon("forward")}</button>
  </div>`;
}
async function review(m, button) {
  const hook = state.status.webhook;
  if (!hook) return;
  button.disabled = true;
  const d = $("dialog");
  const feedback = $("#export-feedback");
  feedback.textContent = "";
  let report;
  try {
    const { title, meeting_date, participants, summary, action_items } =
      await api("meetings/" + m.id);
    report = { title, meeting_date, participants, summary, action_items };
  } catch (err) {
    feedback.textContent =
      "Couldn’t load the report. " + err.message + " Try again.";
    return;
  } finally {
    button.disabled = false;
  }
  if (!button.isConnected || d.open) return;
  dialog(
    "Send to " + hook,
    `<p>Review the report below. The transcript is excluded.</p><pre>${esc(JSON.stringify(report, null, 2))}</pre><button id="confirm" class="primary">Send report</button><p class="feedback" role="status"></p>`,
  );
  const confirm = $("#confirm"),
    message = $(".feedback", d);
  confirm.onclick = async () => {
    confirm.disabled = true;
    message.textContent = "Sending…";
    try {
      await api("meetings/" + m.id + "/webhook", "POST");
      if (!confirm.isConnected) return;
      d.close();
      const note = $("#export-feedback");
      if (note) note.textContent = "Report sent to " + hook;
      toast("Report sent");
    } catch (err) {
      message.textContent = "Report not sent. " + err.message;
      confirm.textContent = "Retry";
      confirm.disabled = false;
      if (!d.open) toast(message.textContent);
    }
  };
}
document.addEventListener("click", (e) => {
  const link = e.target.closest(".exports a.download");
  if (!link) return;
  const target = $("#export-feedback");
  target.textContent =
    link.querySelector("code").textContent + " download requested";
  acknowledge(target);
});
export function meeting(main, m, target) {
  const s = m.summary;
  main.innerHTML = `<header class="meeting-head">
    <div class="bar">
      <a href="#/meetings">‹ Meetings</a>
      <div class="controls"><button id="toggle" aria-controls="transcript">Transcript</button><button id="more" aria-label="Meeting options">•••</button></div>
    </div>
    <div class="bar">
      <div class="grow"><h1>${esc(m.title)}</h1>
        <p class="details"><span>${icon("calendar")}${day(m.meeting_date)}</span>${m.participants ? `<span>${icon("person")}${esc(m.participants)}</span>` : ""} <code>${m.word_count} words</code></p>
      </div>
      ${s ? exportsFor(m) : ""}
    </div>
    ${s ? '<div id="export-feedback" class="feedback" role="status"></div>' : ""}
  </header>
 <div class="workspace"><div id="results">
 ${
   s
     ? `<section class="sheet"><div class="bar section-head"><h2><span aria-hidden="true">01</span>Summary</h2><button class="plain" id="copy">Copy</button></div><p class="summary">${esc(s.summary_text)}</p>
 </section><section class="sheet"><div class="bar section-head"><h2><span aria-hidden="true">02</span>Decisions</h2></div>${s.key_decisions.map((item, i) => `<div class="decision entry" tabindex="-1" id="d${i}">${highlight(esc(item))}</div>`).join("") || "<p>No decisions identified.</p>"}</section>
 <section id="tasks"></section>`
     : `<section class="sheet"><h2>Ready for analysis</h2><p>Find decisions, owners and deadlines in this transcript.</p><a class="primary" href="#/analyze/${m.id}">Analyze</a></section>`
 }</div>
 <section id="transcript"><div class="bar"><h2>Transcript</h2><button class="plain" id="copyText">Copy</button><button aria-label="Close transcript" id="collapse">×</button></div>
 <div class="controls"><input type="search" placeholder="Find in transcript" aria-label="Find in transcript"><code id="hits"></code><button aria-label="Previous match">↑</button><button aria-label="Next match">↓</button></div><article tabindex="0" aria-label="Transcript lines"></article></section></div>`;
  if (s) {
    tasks($("#tasks"), m.action_items);
    main
      .querySelectorAll(".decision")
      .forEach((row, i) => row.style.setProperty("--i", Math.min(i, 5)));
    $("#webhook").onclick = (e) => review(m, e.currentTarget);
    $("#copy").onclick = () => copy(s.summary_text);
  }
  $("#copyText").onclick = () => copy(m.transcript);
  $("#more").onclick = () => {
    const d = dialog(
      "Meeting options",
      `<a class="line" href="#/analyze/${m.id}">${s ? "Analyze again" : "Analyze"}</a><button class="danger" id="delete">Delete meeting</button>`,
    );
    $("#delete").onclick = () => {
      d.close();
      if (confirm("Permanently delete “" + m.title + "” and its actions?"))
        api("meetings/" + m.id, "DELETE")
          .then(() => {
            location.hash = "/meetings";
            toast("Meeting deleted");
          })
          .catch((err) => toast(err.message));
    };
  };
  const workspace = $(".workspace"),
    toggle = $("#toggle"),
    narrow = matchMedia("(max-width: 980px)");
  function show(open) {
    workspace.classList.toggle("expanded", open);
    toggle.setAttribute("aria-expanded", open);
    toggle.textContent = open && narrow.matches ? "Results" : "Transcript";
  }
  show(!narrow.matches && window.preference("transcript") !== "closed");
  toggle.onclick = $("#collapse").onclick = () => {
    const open = !workspace.classList.contains("expanded");
    show(open);
    if (!narrow.matches)
      window.preference("transcript", open ? "open" : "closed");
    toggle.focus();
  };
  const search = $("#transcript input"),
    article = $("article"),
    hits = $("#hits");
  const lines = m.cues?.length
    ? m.cues
    : m.transcript
        .split("\n")
        .filter(Boolean)
        .map((text) => ({ text }));
  let index = 0,
    marks = [];
  function move(delta) {
    if (!marks.length) {
      hits.textContent = search.value ? "0" : "";
      return;
    }
    marks[index].classList.remove("current");
    index = (index + delta + marks.length) % marks.length;
    marks[index].classList.add("current");
    hits.textContent = index + 1 + "/" + marks.length;
    const mark = marks[index];
    const paragraph = mark.closest("p");
    article.scrollTop =
      mark.offsetTop - paragraph.offsetTop < article.clientHeight - 48
        ? paragraph.offsetTop - 12
        : mark.offsetTop - 40;
  }
  function render() {
    const q = search.value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const re = q ? new RegExp("(" + q + ")", "ig") : null;
    article.innerHTML = lines
      .map(({ start, text }) => {
        const speaker =
          !text.toLowerCase().includes(search.value.toLowerCase()) ||
          !search.value.includes(":")
            ? text.match(/^([^:\n]{1,35}):\s+/)
            : null;
        const highlight = (t) =>
          (re ? t.split(re) : [t])
            .map((part, i) =>
              i % 2 ? "<mark>" + esc(part) + "</mark>" : esc(part),
            )
            .join("");
        const speech = speaker
          ? `<strong>${highlight(speaker[1])}</strong> ${highlight(text.slice(speaker[0].length))}`
          : highlight(text);
        return `<p>${start ? `<code>${esc(start)}</code> ` : ""}${speech}</p>`;
      })
      .join("");
    marks = article.querySelectorAll("mark");
    index = 0;
    move(0);
  }
  render();
  search.oninput = render;
  search.onkeydown = (e) => {
    if (e.key === "Enter") move(e.shiftKey ? -1 : 1);
  };
  const [prev, next] = $("#transcript .controls").querySelectorAll("button");
  prev.onclick = () => move(-1);
  next.onclick = () => move(1);
  if (target && /^[ad]\d+$/.test(target))
    document.getElementById(target)?.focus();
}
async function copy(text) {
  try {
    await navigator.clipboard.writeText(text);
    toast("Copied");
  } catch {
    toast("Clipboard unavailable. Select the text to copy.");
  }
}
