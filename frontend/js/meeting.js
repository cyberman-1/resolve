import { controls, editRecord, issues, sourceLines } from "./review.js";
import { highlight } from "../assets/js/ledger.js";
import { $, api, dialog, esc, day, icon, state, toast } from "./api.js";
import { tasks } from "./dashboard.js";
function download(m, format, label) {
  return `<a class="line download" download href="/api/meetings/${m.id}/download?format=${format}" aria-label=".${format} download ${label}">${icon("download")}<code>.${format}</code></a>`;
}
function exportsFor(m) {
  return `<div id="export" class="exports controls" role="group" aria-label="Export meeting">
    ${download(m, "md", "Markdown report")}
    ${download(m, "csv", "Action items")}
    ${download(m, "ics", "Calendar")}
    ${download(m, "json", "JSON report")}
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
    const { title, meeting_date, participants, summary, action_items, notes } =
      await api("meetings/" + m.id);
    report = {
      title,
      meeting_date,
      participants,
      summary,
      action_items,
      notes,
    };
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
    `<p>Review the report below. The raw transcript field is excluded. Reports may quote speech.</p><pre tabindex="0" role="region" aria-label="Report preview">${esc(JSON.stringify(report, null, 2))}</pre><button id="confirm" class="primary">Send report</button><p class="feedback" role="status"></p>`,
  );
  const confirm = $("#confirm"),
    message = $(".feedback", d);
  confirm.onclick = async () => {
    confirm.disabled = true;
    message.textContent = "Sending…";
    try {
      await api("meetings/" + m.id + "/webhook", "POST", report);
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
});
export function meeting(main, m, target) {
  const s = m.summary,
    lines = sourceLines(m);
  main.innerHTML = `<header class="meeting-head">
    <div class="bar">
      <a href="#/meetings">‹ Meetings</a>
      <div class="controls">${s ? '<button id="print">Print brief</button>' : ""}<button id="toggle" aria-controls="transcript"><span>Transcript</span><span>Results</span></button><button id="more" aria-label="Meeting options">•••</button></div>
    </div>
    <div class="bar">
      <div class="grow"><h1 data-meeting="${m.id}">${esc(m.title)}</h1>
        <p class="details"><span>${icon("calendar")}${day(m.meeting_date)}</span>${m.participants ? `<span>${icon("person")}${esc(m.participants)}</span>` : ""} <code>${m.word_count} words</code></p>
      </div>
      ${s ? exportsFor(m) : ""}
    </div>
    ${s ? '<div id="export-feedback" class="feedback" role="status"></div>' : ""}
  </header>
 <div class="workspace"><div id="results">
 ${
   s
     ? `<section class="sheet"><div class="bar section-head"><h2><span aria-hidden="true">01</span>${m.notes?.unsupported ? "Draft summary" : "Summary"}</h2><button class="plain" id="copy">Copy</button></div><p class="summary">${esc(s.summary_text)}</p>
 </section><section class="sheet"><div class="bar section-head"><h2><span aria-hidden="true">02</span>Decisions</h2></div>${s.key_decisions.map((item, i) => `<div class="decision entry" tabindex="-1" id="d${i}">${highlight(esc(item))}${controls(m, "d" + i, null, lines)}</div>`).join("") || "<p>No decisions identified.</p>"}</section>
 <section id="tasks"></section>${issues(m)}`
     : `<section class="sheet"><h2>Ready for analysis</h2><p>Look for decisions, owners and deadlines in this transcript.</p><a class="primary" href="#/analyze/${m.id}">Analyze</a></section>`
 }</div>
 <section id="transcript"><div class="bar"><h2>Transcript</h2><button class="plain" id="copyText">Copy</button><button aria-label="Close transcript" id="collapse">×</button></div>
 <div class="controls"><input type="search" placeholder="Find text" aria-label="Find in transcript"><code id="hits"></code><button aria-label="Previous match">↑</button><button aria-label="Next match">↓</button></div><article tabindex="0" aria-label="Transcript lines"></article></section></div>`;
  if (s) {
    tasks($("#tasks"), m.action_items, () => {}, false, m, lines);
    $("#print").onclick = () => window.print();
    $("#webhook").onclick = (e) => review(m, e.currentTarget);
    $("#copy").onclick = () => copy(s.summary_text);
  }
  $("#copyText").onclick = () => copy(m.transcript);
  $("#more").onclick = () => {
    const d = dialog(
      "Meeting options",
      `${s ? '<button id="recap">Copy email recap</button>' : ""}<a class="line" href="#/analyze/${m.id}">${s ? "Analyze again" : "Analyze"}</a><button class="danger" id="delete">Delete meeting</button>`,
    );
    if (s)
      $("#recap").onclick = () => {
        d.close();
        copy(
          [
            m.title + " · " + day(m.meeting_date),
            s.summary_text,
            "Decisions",
            ...s.key_decisions.map(
              (t, i) =>
                "• " +
                t +
                " (" +
                (m.notes?.refs?.["d" + i]?.status || "proposed") +
                ")",
            ),
            "Open actions",
            ...m.action_items
              .filter((a) => a.status !== "completed")
              .map(
                (a) =>
                  "• " +
                  a.title +
                  " — " +
                  (a.assignee || "Unassigned") +
                  " · " +
                  (a.due_date || "No date"),
              ),
          ].map((field) => field.replace(/[\r\n\u2028\u2029]+/g, " ")).join("\n"),
        );
      };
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
    hits = $("#hits"),
    [prev, next] = $("#transcript .controls").querySelectorAll("button");
  // Keep the complete source for search and copying. Materialize nearby
  // blocks only, preserving their measured heights when they leave view.
  const blockSize = 80;
  const large = lines.length > 600;
  let observer, blocks, pattern, matches, index;
  function paragraph({ start, text }, number) {
    const speaker = !search.value.includes(":") && text.match(/^([^:\n]{1,35}):\s+/);
    const highlight = (t) =>
      (pattern ? t.split(pattern) : [t])
        .map((part, i) => i % 2 ? "<mark>" + esc(part) + "</mark>" : esc(part))
        .join("");
    const speech = speaker
      ? `<strong>${highlight(speaker[1])}</strong> ${highlight(text.slice(speaker[0].length))}`
      : highlight(text);
    return `<p tabindex="-1" id="line-${number + 1}"><code class="number">${String(number + 1).padStart(2, "0")}</code>${start ? `<code>${esc(start)}</code> ` : ""}${speech}</p>`;
  }
  function materialize(block) {
    if (!block || block.firstChild) return;
    const start = Number(block.dataset.start);
    block.style.height = "";
    block.innerHTML = lines.slice(start, start + blockSize)
      .map((line, i) => paragraph(line, start + i)).join("");
  }
  function source(number) {
    if (large) materialize(blocks[Math.floor((number - 1) / blockSize)]);
    return document.getElementById("line-" + number);
  }
  function move(delta) {
    if (!matches.length) {
      hits.textContent = pattern ? "0" : "";
      return;
    }
    article.querySelector("mark.current")?.classList.remove("current");
    index = (index + delta + matches.length) % matches.length;
    hits.textContent = index + 1 + "/" + matches.length;
    const [number, offset] = matches[index];
    const line = source(number);
    const mark = line.querySelectorAll("mark")[offset];
    if (!mark) return;
    mark.classList.add("current");
    article.scrollTop = line.offsetTop +
      (mark.offsetTop < article.clientHeight - 48 ? -12 : mark.offsetTop - 40);
  }
  function render() {
    const q = search.value.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    pattern = q ? new RegExp("(" + q + ")", "ig") : null;
    index = 0;
    matches = [];
    if (pattern) lines.forEach(({ text }, i) => {
      const count = text.match(pattern)?.length || 0;
      for (let j = 0; j < count; j++) matches.push([i + 1, j]);
    });
    prev.disabled = next.disabled = matches.length < 2;
    if (!large) article.innerHTML = lines.map(paragraph).join("");
    else {
      observer?.disconnect();
      observer = new IntersectionObserver((entries) => {
        for (const {target, isIntersecting} of entries) {
          if (isIntersecting) materialize(target);
          else if (target.offsetHeight && target.firstChild &&
                   !target.querySelector(":focus, .evidence, .current")) {
            target.style.height = target.offsetHeight + "px";
            target.replaceChildren();
          }
        }
      }, {root:article, rootMargin:"900px 0px"});
      blocks = [];
      for (let i = 0; i < lines.length; i += blockSize) {
        const block = document.createElement("div");
        block.dataset.start = i;
        block.style.height = Math.min(blockSize, lines.length - i) * 74 + "px";
        blocks.push(block);
        observer.observe(block);
      }
      article.replaceChildren(...blocks);
      materialize(blocks[0]);
    }
    move(0);
  }
  render();
  // Preview a visible reference without moving focus or opening the transcript.
  const results = $("#results");
  function preview() {
    article.querySelector(".preview")?.classList.remove("preview");
    const button =
      results.querySelector("[data-line]:focus-visible") ||
      results.querySelector("[data-line]:hover");
    if (button)
      document
        .getElementById("line-" + button.dataset.line)
        ?.classList.add("preview");
  }
  for (const event of ["pointerover", "pointerout", "focusin", "focusout"])
    results.addEventListener(event, (e) => {
      if (e.target.closest("[data-line]")) preview();
    });
  results.onclick = (e) => {
    const button = e.target.closest("button");
    if (!button) return;
    const { line, edit } = button.dataset;
    if (edit)
      editRecord(m, edit, lines, (updated) => {
        meeting(main, updated, edit);
        const proof = document
          .getElementById(edit)
          ?.querySelector("[data-line]:has(.proof-mark)");
        proof?.classList.add("confirmed");
        document
          .getElementById(edit)
          ?.scrollIntoView({ block: "center", behavior: "instant" });
      });
    if (!line) return;
    show(true);
    article.querySelector(".evidence")?.classList.remove("evidence");
    const sentence = source(Number(line));
    if (!sentence) return;
    sentence.classList.add("evidence");
    sentence.focus({ preventScroll: true });
    article.scrollTop = sentence.offsetTop - article.clientHeight * 0.35;
    if (narrow.matches) $("#transcript").scrollIntoView({ block: "start" });
    $("#announcer").textContent = "Line " + line + ". " + lines[line - 1].text;
  };
  if (/^t[0-9a-f]+$/.test(target || "") && target.length < 1100) {
    show(true);
    search.value = new TextDecoder().decode(
      new Uint8Array(
        target
          .slice(1)
          .match(/../g)
          ?.map((v) => parseInt(v, 16)),
      ),
    );
    render();
    search.focus();
  }
  search.oninput = render;
  search.onkeydown = (e) => {
    if (e.key === "Enter") move(e.shiftKey ? -1 : 1);
  };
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
