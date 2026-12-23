import { rememberRows } from "../assets/js/motion.js";
import { $, esc, day, icon, header, state, newButton, link } from "./api.js";
import { picker } from "./filters.js";
export function historyPage(main) {
  const h = state.history;
  main.innerHTML =
    header(
      "Meetings",
      newButton,
      `${state.meetings.length} saved · ${state.meetings.filter((m) => m.has_summary).length} analyzed`,
    ) +
    `<section><div class="bar"><input type="search" aria-label="Search meetings" placeholder="Search meetings" value="${esc(h.q)}"><div class="controls"><div id="history-filter"></div><div id="history-sort"></div></div></div><div id="list"></div></section>`;
  const input = $("input", main);
  picker(
    $("#history-filter"),
    "Status",
    [
      ["all", "All meetings"],
      ["yes", "Analyzed"],
      ["no", "Pending"],
    ],
    h.filter,
    (v) => {
      h.filter = v;
      render();
    },
  );
  picker(
    $("#history-sort"),
    "Sort by",
    [
      ["date", "Newest first"],
      ["title", "Title"],
      ["tasks", "Open actions"],
    ],
    h.sort,
    (v) => {
      h.sort = v;
      render(true);
    },
  );
  function render(sorting = false) {
    h.q = input.value;
    const list = state.meetings.filter(
      (m) =>
        m.title.toLowerCase().includes(h.q.toLowerCase()) &&
        (h.filter === "all" || m.has_summary === (h.filter === "yes")),
    );
    list.sort((a, b) =>
      h.sort === "date"
        ? b.meeting_date.localeCompare(a.meeting_date)
        : h.sort === "title"
          ? a.title.localeCompare(b.title)
          : b.pending_actions - a.pending_actions,
    );
    const move = rememberRows($("#list"), { sorting });
    $("#list").innerHTML =
      list
        .map(
          (m) =>
            `<div class="line history" id="meeting-${m.id}"><a class="grow" href="${link(m.id)}">${icon("Meetings")} <strong class="meeting-name">${esc(m.title)}</strong><small>${day(m.meeting_date)} · ${m.word_count} words</small></a>${m.has_summary ? `<span>${m.pending_actions} open</span><span class="success">Analyzed</span>` : `<a class="badge" href="#/analyze/${m.id}">Pending</a>`}</div>`,
        )
        .join("") ||
      '<p class="empty">No meetings found. Clear filters or add a transcript.</p>';
    move();
  }
  input.oninput = () => render();
  state.updateAction = ({ meeting_id, status }) => {
    const meeting = state.meetings.find((m) => m.id === meeting_id);
    if (!meeting || !input.isConnected) return;
    meeting.pending_actions += status === "pending" ? 1 : -1;
    render();
  };
  render();
}
