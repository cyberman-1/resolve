import { rememberRows, feedback } from "../assets/js/motion.js";
import { controls } from "./review.js";
import { checkbox } from "../assets/js/ledger.js";
import {
  $,
  api,
  day,
  today,
  icon,
  esc,
  toast,
  state,
  newButton,
  link,
} from "./api.js";
import { segments, picker } from "./filters.js";

const late = (a, date) =>
  a.status !== "completed" && a.due_date && a.due_date < date;
const shortDate = (date) => day(date).split(",")[0];

export function tasks(
  root,
  items,
  changed = () => {},
  dashboard = false,
  meeting = null,
  lines = [],
) {
  let filter = "All",
    owner = "";
  const owners = [
    ...new Set(items.map((a) => a.assignee || "Unassigned")),
  ].sort();
  root.innerHTML = `<div class="bar ${dashboard ? "" : "section-head"}"><h2>${dashboard ? "" : '<span aria-hidden="true">03</span>'}Action items</h2><div id="owners"></div></div><div id="task-tabs"></div>${dashboard ? '<div class="headings mono" aria-hidden="true"><span>Source</span><span>Action</span><span>Owner</span><span>Due</span></div>' : ""}<div class="rows"></div>`;
  const selectOwner = picker(
    $("#owners", root),
    "Filter by owner",
    [["", "All owners"], ...owners.map((o) => [o, o])],
    owner,
    (v) => {
      owner = v;
      render();
    },
    "person",
  );
  const tabs = $("#task-tabs", root);
  const select = segments(
    tabs,
    "Task status",
    ["All", "Overdue", "Upcoming", "Done"],
    filter,
    set,
  );
  function set(value) {
    if (dashboard)
      $(".stats button").setAttribute("aria-pressed", value === "Open");
    filter = value;
    select(value);
    render();
  }
  // Undo can outlive this view. Apply the saved status to the visible list.
  state.updateAction = ({ id, status }) => {
    const item = items.find((a) => a.id === id);
    if (!item || !root.isConnected) return;
    item.status = status;
    render();
    changed();
  };
  async function toggle(a, done) {
    const next = done ? "completed" : "pending";
    try {
      const saved = await api("meetings/actions/" + a.id + "/status?status=" + next, "PATCH");
      state.updateAction?.(saved);
      toast(done ? "Action completed" : "Action reopened", () =>
        toggle(a, !done),
      );
    } catch (e) {
      if (root.isConnected) render();
      toast(e.message);
    }
    if (!root.isConnected) return;
    if (done && a.status === next)
      $("#a" + a.id + " .check", root)?.classList.add("written");
    const nextBox =
      $("#a" + a.id + " input", root) ||
      $(".rows input", root) ||
      $("[aria-pressed=true]", tabs) ||
      tabs.firstElementChild;
    nextBox.focus({ preventScroll: true });
  }
  function render() {
    const rows = $(".rows", root);
    const move = rememberRows(rows);
    const date = today();
    const visible = items
      .filter(
        (a) =>
          (!owner || (a.assignee || "Unassigned") === owner) &&
          {
            All: true,
            Open: a.status === "pending",
            Done: a.status === "completed",
            Overdue: late(a, date),
            Upcoming: a.status === "pending" && a.due_date >= date,
          }[filter],
      )
      .sort(
        (a, b) =>
          b.status.localeCompare(a.status) ||
          (a.due_date || "z").localeCompare(b.due_date || "z"),
      );
    let group;
    rows.innerHTML =
      visible
        .map((a) => {
          const done = a.status === "completed",
            over = late(a, date),
            due = a.due_date;
          const label = done
            ? "Done"
            : over
              ? "Overdue"
              : due === date
                ? "Today"
                : due
                  ? "Upcoming"
                  : "No deadline";
          const heading =
            dashboard && group !== label
              ? `<h3 class="${over ? "danger" : ""}">${label}</h3>`
              : "";
          group = label;
          const title = esc(a.title);
          return `${heading}<div tabindex="-1" class="task item ${done ? "done" : ""}" id="a${a.id}">
 ${checkbox(title, done)}<div class="entry">
 ${dashboard ? `<a class="task-title" href="${link(a.meeting_id)}/a${a.id}"><span class="task-text">${title}</span><span class="source">${icon("Meetings")}${esc(a.meeting_title)}</span></a>` : `<span class="task-title"><span class="task-text">${title}</span></span>`}
 <span class="owner">${esc(a.assignee || "Unassigned")}</span>
 <span class="due ${over ? "danger" : ""}" title="${over ? "Overdue, " : ""}${due ? day(due) : "No deadline"}">${due === date ? "Today" : due ? shortDate(due) : "—"}</span></div>${meeting ? controls(meeting, "a" + a.id, a, lines) : ""}</div>`;
        })
        .join("") ||
      (items.length
        ? '<div class="empty">No matching actions. <button class="secondary">Clear filters</button></div>'
        : '<p class="empty">No actions recorded yet.</p>');
    move();
    const clear = $(".empty button", rows);
    if (clear)
      clear.onclick = () => {
        owner = "";
        selectOwner("");
        set("All");
        $("button", tabs).focus();
      };
    rows.querySelectorAll("input").forEach(
      (box, i) =>
        (box.onchange = () => {
          box.disabled = true;
          toggle(visible[i], box.checked);
        }),
    );
  }
  render();
  return (value) => {
    set(value);
    if (value === "Open") $(".stats button").focus();
    else $("[aria-pressed=true]", tabs).focus();
  };
}

function quickUpload() {
  const bar = $(".quick"),
    file = $("#quick-file");
  function open(draft) {
    state.draft = draft;
    location.hash = "/upload";
  }
  file.onchange = () => {
    if (file.files.length) open({ file: file.files[0] });
  };
  $("#paste").onclick = () => open({ text: "" });
  bar.ondragover = (e) => {
    e.preventDefault();
    bar.classList.add("dragging");
  };
  bar.ondragleave = (e) => {
    if (!bar.contains(e.relatedTarget)) bar.classList.remove("dragging");
  };
  bar.ondrop = (e) => {
    e.preventDefault();
    bar.classList.remove("dragging");
    if (e.dataTransfer.files.length) open({ file: e.dataTransfer.files[0] });
    else if (e.dataTransfer.getData("text/plain"))
      open({ text: e.dataTransfer.getData("text/plain") });
  };
  bar.onpaste = (e) => {
    e.preventDefault();
    open({ text: e.clipboardData.getData("text/plain") });
  };
}

export function dashboard(main, items) {
  const meetings = state.meetings,
    pending = meetings.filter((m) => !m.has_summary);
  const recent = meetings.filter((m) => m.has_summary).slice(0, 5);
  const feed = (
    title,
    list,
    wait,
  ) => `<section><div class="bar"><h2>${title}</h2><a href="#/${wait ? "analyze" : "meetings"}">View all ${icon("arrow")}</a></div>
 ${
   list
     .map(
       (
         m,
       ) => `<a class="feed" href="${wait ? "#/analyze/" + m.id : link(m.id)}">
 ${wait ? icon("wave") : icon("Meetings")}<div class="grow"><strong class="meeting-name">${esc(m.title)}</strong><small>${wait ? m.word_count + " words" : `<span data-open-count="${m.id}"></span>`}</small></div>
 ${wait ? `<span class="run">${icon("Analyze")}Analyze</span>` : `<code>${shortDate(m.meeting_date)}</code>`}</a>`,
     )
     .join("") ||
   `<p>${wait ? "All transcripts analyzed." : "Analyzed meetings will appear here."}</p>`
 }</section>`;
  const decisions = meetings.flatMap((m) =>
    (m.decisions || []).map((text, i) => ({ m, text, i })),
  );
  const entries = decisions.map(
    ({ m, text, i }) =>
      `<a class="feed" href="${link(m.id)}/d${i}"><code>${shortDate(m.meeting_date)}</code><div class="grow">${esc(text)}<small>${esc(m.title)}</small></div></a>`,
  );
  const log = entries.length
    ? `<section class="timeline">
    <div class="bar"><h2>Decision log</h2>
    ${entries.length > 2 ? `<button class="plain" aria-controls="older" aria-expanded="false">Show all ${entries.length}</button>` : ""}</div>
    ${entries.slice(0, 2).join("")}<div id="older" hidden>${entries.slice(2).join("")}</div>
    </section>`
    : "";
  main.innerHTML = `<header class="bar home"><div><h1>Dashboard</h1><div class="stats"></div></div>${newButton}</header>
 <div class="quick"><label>${icon("wave")}<input id="quick-file" type="file" accept=".vtt,.srt,.txt,.md,.docx" aria-label="Choose transcript"><span>Drop a transcript here <small>TXT MD DOCX VTT SRT · 2 MB max</small></span></label><button id="paste" aria-label="Paste text">${icon("paste")}Paste text</button></div>
 ${meetings.length ? `<div class="columns ledger"><section id="tasks"></section><div class="stack">${feed("Ready to analyze", pending.slice(0, 4), true)}${log}${feed("Recent meetings", recent, false)}</div></div>` : '<section class="empty"><h2>Start with your first transcript</h2><p>Drop a file above or paste meeting notes to get started.</p><button id="example" class="primary">Open sample meeting</button><a href="#/upload/sample" class="secondary">Try a sample transcript</a></section>'}`;
  quickUpload();
  const expand = $(".timeline button");
  if (expand)
    expand.onclick = () => {
      const older = $("#older");
      older.hidden = !older.hidden;
      expand.setAttribute("aria-expanded", String(!older.hidden));
      expand.textContent = older.hidden
        ? "Show all " + entries.length
        : "Show fewer";
    };
  if ($("#example"))
    $("#example").onclick = async (e) => {
      e.currentTarget.disabled = true;
      try {
        location.hash = link((await api("meetings/sample", "POST")).id);
      } catch (err) {
        toast(err.message);
        if ($("#example")) $("#example").disabled = false;
      }
    };
  const set = meetings.length ? tasks($("#tasks"), items, stats, true) : null;
  function stats() {
    const date = today();
    for (const node of main.querySelectorAll("[data-open-count]")) {
      const count = items.filter(
        (a) =>
          a.meeting_id === Number(node.dataset.openCount) &&
          a.status === "pending",
      ).length;
      node.textContent = count
        ? count + " open action" + (count === 1 ? "" : "s")
        : "No open actions";
    }
    const isOpen = $(".stats button")?.getAttribute("aria-pressed") === "true";
    const counters = [...document.querySelectorAll(".stats code")];
    $(".stats").innerHTML = [
      ["open", items.filter((a) => a.status === "pending").length],
      ["overdue", items.filter((a) => late(a, date)).length],
      ["ready", pending.length],
      ["meetings", meetings.length],
    ]
      .map(
        ([text, n], i) =>
          `<button ${i < 2 && !meetings.length ? "disabled" : ""} class="${i === 1 && n ? "danger" : ""}"><span class="wheel"><code><span>${n}</span></code></span> ${text}</button>`,
      )
      .join("");
    $(".stats button").setAttribute("aria-pressed", isOpen);
    document.querySelectorAll(".stats code").forEach((number, i) => {
      const old = counters[i]?.textContent;
      if (old == null || old === number.textContent) return;
      const direction = Number(old) < Number(number.textContent) ? 1 : -1;
      number.dataset.old = old;
      number.style.setProperty("--previous", -100 * direction + "%");
      feedback(number, [
        { transform: `translateY(${direction * 100}%)` },
        { transform: "none", opacity: 1 },
      ]);
    });
    $(".stats")
      .querySelectorAll("button")
      .forEach(
        (b, i) =>
          (b.onclick = () =>
            i < 2
              ? set?.(i ? "Overdue" : "Open")
              : (location.hash = i === 2 ? "/analyze" : "/meetings")),
      );
  }
  stats();
}
