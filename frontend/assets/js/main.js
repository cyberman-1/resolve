import { reduced } from "./motion.js";
const $ = (s) => document.querySelector(s);
function bookmark() {
  if (location.hash.startsWith("#/")) location.replace("/app" + location.hash);
}
bookmark();
addEventListener("hashchange", bookmark);
$("#theme").onclick = () => {
  const next =
    document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  window.preference("appearance", next);
  window.applyTheme(next);
};
for (const button of document.querySelectorAll(".command")) {
  const label = button.querySelector("span"),
    code = button.querySelector("code");
  label.setAttribute("aria-live", "polite");
  button.onclick = async () => {
    try {
      await navigator.clipboard.writeText(code.textContent);
      label.textContent = "Copied";
    } catch {
      getSelection().selectAllChildren(code);
      label.textContent = "Select";
    }
    setTimeout(() => (label.textContent = "Copy"), 1800);
  };
}
$("#source").onclick = (e) => {
  const on = $("#proof").classList.toggle("traced");
  e.currentTarget.setAttribute("aria-pressed", on);
  e.currentTarget.textContent = on ? "Hide source" : "Show line 03";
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
let frame;
function draw() {
  const v = Number(slider.value);
  $(".spread").style.setProperty("--reveal", v + "%");
  slider.setAttribute("aria-valuetext", v + "% meeting brief");
  $(".brief").setAttribute("aria-hidden", v === 0);
  $(".original").setAttribute("aria-hidden", v === 100);
  const status =
    v === 0
      ? "Drag to compare or run the bundled example. No server or model needed."
      : v === 100
        ? "Sample complete. One decision and one action, ready to review."
        : v < 33
          ? "Reader finds three speakers."
          : v < 66
            ? "Analyst identifies the limit."
            : "Tracker assigns the invites to Sam.";
  if ($("#stage").textContent !== status) $("#stage").textContent = status;
}
slider.oninput = () => {
  cancelAnimationFrame(frame);
  draw();
};
function play(to) {
  cancelAnimationFrame(frame);
  const start = performance.now(),
    from = Number(slider.value);
  function tick(t) {
    const u = reduced.matches
      ? 1
      : Math.min(1, Math.max(0, (t - start) / 1400));
    slider.value = from + (to - from) * u * u * (3 - 2 * u);
    draw();
    if (u < 1) frame = requestAnimationFrame(tick);
  }
  frame = requestAnimationFrame(tick);
}
$("#before").onclick = () => play(0);
$("#run").onclick = () => play(100);
$('[aria-controls="citation"]').onclick = (e) => {
  const cite = $("#citation");
  cite.hidden = !cite.hidden;
  e.currentTarget.setAttribute("aria-expanded", !cite.hidden);
};
$("#save").onclick = () => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(
      [
        "# Launch review\n\n## Decisions\nLimit the beta to 50 readers.\n\n## Action items\n- [ ] Sam will send the invites by Friday.\n",
      ],
      { type: "text/markdown" },
    ),
  );
  a.download = "launch-review.md";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
$("#keys").onclick = () => $("dialog").showModal();
document.onkeydown = (e) => {
  if (e.key === "?" && !$("dialog").open) $("#keys").click();
};
