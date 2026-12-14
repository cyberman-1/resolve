import { demo } from "./hero-demo.js";
import { backdrop } from "./canvas-backdrop.js";
import { pipeline } from "./scroll-stage.js";
import { cases } from "./usecases.js";
import { motion, reduced, acknowledge } from "./motion.js";

function bookmark() {
  if (location.hash.startsWith("#/")) location.replace("/app" + location.hash);
}
bookmark();
addEventListener("hashchange", bookmark);

function inspector() {
  const buttons = document.querySelectorAll(".switch button");
  const count = document.querySelector(".network strong"),
    trace = document.querySelector(".network pre");
  let frame = 0;
  function select(index) {
    buttons.forEach((b, i) => b.setAttribute("aria-pressed", index === i));
    trace.textContent = index
      ? "↑ POST  /upload      transcript\n↑ POST  /analyze     meeting ID\n↑ GET   /report      results"
      : "↳ READ  local file\n↳ POST  localhost:11434\n↳ SAVE  local SQLite";
    const start = performance.now(),
      from = Number(count.textContent),
      to = index ? 3 : 0;
    cancelAnimationFrame(frame);
    function tick(now) {
      const p = reduced.matches ? 1 : Math.min(1, (now - start) / 400);
      count.textContent = Math.round(from + (to - from) * p);
      if (p < 1) frame = requestAnimationFrame(tick);
    }
    if (from === to) count.textContent = to;
    else frame = requestAnimationFrame(tick);
  }
  buttons.forEach((b, i) => (b.onclick = () => select(i)));
  select(0);
}
for (const btn of document.querySelectorAll(".copy")) {
  const block = btn.closest("article").querySelector("pre");
  btn.setAttribute("aria-live", "polite");
  let timer;
  btn.onclick = async () => {
    try {
      await navigator.clipboard.writeText(block.textContent);
      btn.textContent = "Copied ✓";
      acknowledge(btn);
    } catch {
      getSelection().selectAllChildren(block);
      btn.textContent = "Selected";
    }
    clearTimeout(timer);
    timer = setTimeout(() => (btn.textContent = "Copy"), 1800);
  };
}
demo();
backdrop();
inspector();
pipeline();
cases();
motion();
