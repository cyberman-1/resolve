import { switchTheme } from "./motion.js";
import { icon } from "./icons.js";
import { checkbox } from "./ledger.js";
const $ = (s) => document.querySelector(s);
const REPO_URL = "https://github.com/cyberman-1/resolve";
const WAITLIST_URL = "";
const local = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);

if (local) {
  for (const [selector, name] of [
    [".enter", "Open app"],
    [".actions .primary", "Open Resolve"],
    [".footer-entry", "Open app"],
    ["#settings-link", "Inspect local settings"],
  ]) {
    const link = $(selector);
    link.href = selector === "#settings-link" ? "/app#/settings" : "/app";
    link.innerHTML = name + " " + icon("forward");
  }
  $(".secondary-link").href = "#demo";
  $(".secondary-link").innerHTML = "Try the demo " + icon("down");
  $(".installation a").href = "/source";
  $("footer [data-repo]").href = "/changelog";
  function bookmark() {
    if (location.hash.startsWith("#/"))
      location.replace("/app" + location.hash);
  }
  bookmark();
  addEventListener("hashchange", bookmark);
} else {
  for (const link of document.querySelectorAll("[data-repo]"))
    link.href = REPO_URL + link.dataset.repo;
}
if (WAITLIST_URL) {
  $("#waitlist a").href = WAITLIST_URL;
  $("#waitlist").hidden = false;
}
for (const line of document.querySelectorAll("[data-clone]"))
  line.textContent = `git clone ${REPO_URL}\ncd resolve\n`;

document
  .querySelectorAll("[data-icon]")
  .forEach((el) => (el.outerHTML = icon(el.dataset.icon)));
$("#theme").innerHTML = icon("moon") + icon("sun");
$("#theme").onclick = () => {
  const next =
    document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  switchTheme(next);
};
const tabs = [...document.querySelectorAll('#setup [role="tab"]')];
const command = $(".command");
let reset;
function selectTab(selected) {
  for (const tab of tabs) {
    const active = selected === tab;
    tab.setAttribute("aria-selected", active);
    tab.tabIndex = active ? 0 : -1;
    document
      .getElementById(tab.getAttribute("aria-controls"))
      .setAttribute("aria-hidden", !active);
  }
  command.textContent = "Copy";
  selected.focus();
}
tabs.forEach((tab, index) => {
  tab.onclick = () => selectTab(tab);
  tab.onkeydown = (event) => {
    const next = {
      ArrowRight: (index + 1) % tabs.length,
      ArrowLeft: (index + tabs.length - 1) % tabs.length,
      Home: 0,
      End: tabs.length - 1,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    selectTab(tabs[next]);
  };
});
command.onclick = async () => {
  const code = $('#setup [role="tabpanel"]:not([aria-hidden="true"]) code');
  let copied = false;
  try {
    await navigator.clipboard.writeText(code.textContent);
    copied = true;
  } catch {
    const selection = getSelection();
    selection.selectAllChildren(code);
    try {
      copied = document.execCommand("copy");
    } catch {
      // Leave the commands selected for manual copying.
    }
    if (copied) selection.removeAllRanges();
  }
  if (code.closest('[aria-hidden="true"]')) return;
  command.textContent = copied ? "Copied" : "Press ⌘/Ctrl+C";
  clearTimeout(reset);
  reset = setTimeout(() => (command.textContent = "Copy"), 2200);
};
$("#context").append(
  ...Array.from($("#lines").children)
    .slice(1, 4)
    .map((p) => p.cloneNode(true)),
);
$("#phrase").onclick = $("#source").onclick = () => {
  const open = $("#context").hidden;
  $("#context").hidden = !open;
  $("#phrase").setAttribute("aria-expanded", open);
  $("#source").setAttribute("aria-pressed", open);
  $("#source").textContent = open ? "Hide source" : "Show line 03";
};
function network() {
  $(".machine").classList.toggle("offline", !navigator.onLine);
  $("#offline-note").textContent = navigator.onLine
    ? "Disconnect from the network and try the bundled sample."
    : "Network off. Check the source and save the sample offline.";
  $("#network").textContent = navigator.onLine
    ? "Offline-ready sample"
    : "Network off · Sample ready";
}
network();
addEventListener("online", network);
addEventListener("offline", network);
const checks = $("#checks");
function openChecks() {
  if (location.hash === "#checks") checks.open = true;
}
window.addEventListener("hashchange", openChecks);
openChecks();
$(".sample-note a").onclick = () => {
  checks.open = true;
};
const slider = $("#reveal");
const spread = $(".spread");
function draw(move = true) {
  const v = Number(slider.value);
  if (move)
    spread.scrollLeft = ((spread.scrollWidth - spread.clientWidth) * v) / 100;
  slider.setAttribute(
    "aria-valuetext",
    v === 0
      ? "Transcript"
      : v === 100
        ? "Meeting ledger"
        : v + " of 100 toward ledger",
  );
  const message =
    v === 100
      ? "Sample complete. Check the source or mark an action done."
      : v === 0
        ? "Original transcript · Launch review"
        : "Reviewed sample · No model required";
  if ($("#stage").textContent !== message) $("#stage").textContent = message;
}
slider.oninput = () => draw();
spread.addEventListener("scroll", () => {
  const range = spread.scrollWidth - spread.clientWidth;
  if (!range) return;
  const value = Math.round((100 * spread.scrollLeft) / range);
  if (value === Number(slider.value)) return;
  slider.value = value;
  draw(false);
});
new ResizeObserver(() => draw()).observe(spread);
$("#before").onclick = () => {
  slider.value = 0;
  draw();
};
$("#run").onclick = () => {
  slider.value = 100;
  draw();
};
// ResizeObserver positions the spread after the first layout. Reading its
// width while the sample is being assembled would force a synchronous layout.
draw(false);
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

// Input finishes the opening stroke once. It never restarts on focus changes.
function finishProof() {
  for (const animation of $("#proof").getAnimations({ subtree: true }))
    animation.finish();
  removeEventListener("pointerdown", finishProof);
  removeEventListener("keydown", finishProof);
}
addEventListener("pointerdown", finishProof);
addEventListener("keydown", finishProof);

// Unsupported timelines and reduced motion keep the completed drawing.
// A brief change in ink density is the only entrance. No scroll handler.
const processPlate = $(".process");
if ("IntersectionObserver" in window) {
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    if (!getComputedStyle(processPlate).getPropertyValue("--scrub")) {
      processPlate.animate?.([{ opacity: 0.75 }, { opacity: 1 }], 120);
    }
  });
  observer.observe(processPlate);
}
