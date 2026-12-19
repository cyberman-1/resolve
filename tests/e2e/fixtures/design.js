import { $, dialog, icon, toast, state, providerHelp } from "/js/api.js";
import { paths } from "/assets/js/icons.js";
import { checkbox } from "/assets/js/ledger.js";
import { controls } from "/js/review.js";
import { segments } from "/js/filters.js";
import { palette, pages } from "/js/palette.js";

$("nav").innerHTML = pages
  .map((p) => `<a href="/app#/${p.toLowerCase()}">${icon(p)}${p}</a>`)
  .join("");
$("#theme").innerHTML = icon("moon") + icon("sun");
function theme(mode) {
  window.preference("appearance", mode);
  window.applyTheme(mode);
  select(mode[0].toUpperCase() + mode.slice(1));
}
const select = segments(
  $("#mode"),
  "Appearance",
  ["Light", "Dark", "System"],
  "System",
  (v) => theme(v.toLowerCase()),
);
const saved = window.preference("appearance") || "system";
select(saved[0].toUpperCase() + saved.slice(1));
$("#theme").onclick = () =>
  theme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");
$("#icons").innerHTML = Object.keys(paths).map(icon).join("");
$("#search").onclick = $("#commands").onclick = () => palette("/app");
document.onkeydown = (e) => {
  if (
    (e.ctrlKey || e.metaKey) &&
    e.key.toLowerCase() === "k" &&
    !$("dialog").open
  ) {
    e.preventDefault();
    palette("/app");
  }
};
$("#notify").onclick = () =>
  toast("Sample toast", () => toast("Undo selected"));
$("#open").onclick = () =>
  dialog(
    "Example dialog",
    "<p>Press Escape or use Close to return to the reference.</p>",
  );
const rows = [
  ["Send the invites", "Sam", "Friday"],
  ["Check the signup form", "Unassigned", "—"],
];
$("#tasks").innerHTML = rows
  .map(
    ([task, owner, due], i) =>
      `<div class="item task">${checkbox(task, i === 0)}<div class="entry"><span class="task-text">${task}</span><span class="owner">${owner}</span><span class="due">${due}</span></div></div>`,
  )
  .join("");
let filter = "All";
function show(value) {
  filter = value;
  for (const row of $("#tasks").children)
    row.hidden =
      value !== "All" && $("input", row).checked !== (value === "Done");
}
segments($("#tabs"), "Task status", ["All", "Open", "Done"], filter, show);
$("#tasks").onchange = () => show(filter);
const refs = {
  d0: { line: 3, verified: true, status: "decided" },
  d1: { line: 3 },
  d2: { status: "reversed" },
  a1: { line: 3, verified: true },
};
const lines = [{}, {}, { text: "Nina: Let’s cap the beta at 50 readers." }];
$("#proofs").innerHTML = Object.keys(refs)
  .map(
    (key) =>
      `<div class="entry">${controls({ notes: { refs } }, key, key === "a1" ? {} : null, lines)}</div>`,
  )
  .join("");
$("#proofs").onclick = (e) => {
  const b = e.target.closest("button");
  if (b?.dataset.line) $("#line-3").focus();
  if (b?.dataset.edit)
    dialog(
      "Review example",
      "<p>In a meeting, use this control to check the wording, source and missing fields.</p><a class='secondary' href='/app#/meetings'>Open meetings</a>",
    );
};
for (const [id, status] of [
  ["offline", "offline"],
  ["missing", "online"],
]) {
  state.status = {
    status,
    host: "host.docker.internal",
    docker: true,
    model: "mistral",
  };
  $("#" + id).innerHTML = providerHelp().replace(
    'href="#/settings"',
    'href="/app#/settings"',
  );
}
document.querySelectorAll(".copy-command").forEach(
  (b) =>
    (b.onclick = async () => {
      try {
        await navigator.clipboard.writeText(
          b.previousElementSibling.textContent,
        );
        toast("Command copied");
      } catch {
        toast("Select the command to copy it.");
      }
    }),
);
