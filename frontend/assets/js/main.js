import { icon } from "./icons.js";
import { checkbox } from "./ledger.js";
const $ = (s) => document.querySelector(s);
function bookmark() {
  if (location.hash.startsWith("#/")) location.replace("/app" + location.hash);
}
bookmark();
addEventListener("hashchange", bookmark);
document
  .querySelectorAll("[data-icon]")
  .forEach((el) => (el.outerHTML = icon(el.dataset.icon)));
$("#theme").innerHTML = icon("moon") + icon("sun");
$("#theme").onclick = () => {
  const next =
    document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  window.preference("appearance", next);
  window.applyTheme(next);
};
const command = $(".command");
let reset;
command.onclick = async () => {
  const text = command.querySelector("code"),
    label = command.querySelector("span");
  try {
    await navigator.clipboard.writeText(text.textContent);
    label.textContent = "Copied";
  } catch {
    getSelection().selectAllChildren(text);
    label.textContent = "Select";
  }
  clearTimeout(reset);
  reset = setTimeout(() => (label.textContent = "Copy"), 1800);
};
$("#context").append(
  ...Array.from($("#lines").children)
    .slice(1, 4)
    .map((p) => p.cloneNode(true)),
);
$("#source").onclick = (e) => {
  const open = $("#context").hidden;
  $("#context").hidden = !open;
  e.currentTarget.setAttribute("aria-pressed", open);
  e.currentTarget.textContent = open ? "Hide source" : "Show line 03";
};
function network() {
  $("#network").textContent = navigator.onLine
    ? "Offline-ready sample"
    : "Network off · Sample ready";
}
network();
addEventListener("online", network);
addEventListener("offline", network);
const slider = $("#reveal");
function draw() {
  const v = Number(slider.value);
  $(".spread").style.setProperty("--share", 35 + 0.3 * v + "%");
  // On phones the spread is stacked. Let the reader shorten the excerpt
  // to bring the ledger into view while keeping all lines scrollable.
  const original = $(".original");
  original.hidden = v === 100;
  original.style.setProperty(
    "--excerpt",
    v <= 50 ? "none" : 100 + (100 - v) * 7 + "px",
  );
  if (v === 0) original.scrollTop = 0;
  $(".spread").classList.toggle("before", v === 0);
  slider.setAttribute(
    "aria-valuetext",
    v === 0
      ? "Transcript"
      : v === 100
        ? "Meeting ledger"
        : v + "% toward ledger",
  );
  $("#stage").textContent =
    v === 100
      ? "Sample complete. Check the source or mark an action done."
      : v === 0
        ? "Original transcript alongside the reviewed sample."
        : "Reviewed sample · No model required";
}
slider.oninput = draw;
$("#before").onclick = () => {
  slider.value = 0;
  draw();
};
$("#run").onclick = () => {
  slider.value = 100;
  draw();
};
draw();
$('[aria-controls="citation"]').onclick = (e) => {
  $("#citation").hidden = !$("#citation").hidden;
  e.currentTarget.setAttribute("aria-expanded", !$("#citation").hidden);
};
const tasks = [
  ["Send the invites", "Sam", "Friday"],
  ["Check the signup form", "Unassigned", "No date"],
];
$(".samples").innerHTML = tasks
  .map(
    ([text, owner, due]) =>
      `<div class="item">${checkbox(text)}<div class="entry"><span class="task-text">${text}</span><span class="owner">${owner}</span><span class="due">${due}</span></div></div>`,
  )
  .join("");
$("#save").onclick = () => {
  const boxes = document.querySelectorAll(".samples input");
  const list = tasks.map(
    ([task, owner, date], i) =>
      `- [${boxes[i].checked ? "x" : " "}] ${task} — ${owner} · ${date}`,
  );
  const markdown = [
    "# Launch review",
    "",
    "## Decisions",
    "Limit the beta to 50 readers. (Line 03)",
    "",
    "## Action items",
    ...list,
    "",
  ].join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([markdown], { type: "text/markdown" }));
  a.download = "launch-review.md";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
$("#keys").onclick = () => $("dialog").showModal();
document.onkeydown = (e) => {
  if (e.key === "?" && !$("dialog").open) $("#keys").click();
};
