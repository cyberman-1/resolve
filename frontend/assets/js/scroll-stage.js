import { samples } from "./hero-demo.js";
import { reduced } from "./motion.js";

export function pipeline() {
  const root = document.querySelector("#pipeline");
  const rail = [...root.querySelectorAll(".rail button")];
  const rows = samples[0].lines;
  const wall = rows
    .map(
      ([speaker, phrase, title, owner]) =>
        `<p><b>${speaker}</b> <span class="${title && !owner ? "key" : ""}">${phrase}</span></p>`,
    )
    .join("");
  const decisions = rows
    .filter((r) => r[2] && !r[3])
    .map((r) => `<p>${r[2]}</p>`)
    .join("");
  const tasks = rows
    .filter((r) => r[3])
    .map(
      (r) =>
        `<tr><td>□ &nbsp;${r[2]}</td><td>${r[3]}</td><td>${r[4]}</td></tr>`,
    )
    .join("");
  const frames = [
    [
      "Reader",
      "Find the people and context in pasted text or a TXT, MD, DOCX, VTT or SRT file.",
      `<div class="wall">${wall}</div>`,
    ],
    [
      "Analyst",
      "Check suggested decisions against numbered transcript lines. You verify the source.",
      `<div class="wall">${wall}</div><div class="clipping"><h3>Decisions</h3>${decisions}</div>`,
    ],
    [
      "Tracker",
      "Review owners and deadlines. Tick off each action as your team finishes it.",
      `<div class="organized"><table><thead><tr><th>Action</th><th>Owner</th><th>Due</th></tr></thead><tbody>${tasks}</tbody></table><div class="outputs"><a href="#markdown">View Markdown</a><a href="#csv">View CSV</a><a href="#webhook">View webhook JSON</a></div></div>`,
    ],
  ];
  const stack = document.querySelector("#frames");
  stack.innerHTML = frames
    .map(
      ([name, desc, art], i) =>
        `<section class="frame" id="stage-${i}" data-reveal><div><span class="display" aria-hidden="true">0${i + 1}</span><h2>${name}</h2><p>${desc}</p></div><div class="art">${art}</div></section>`,
    )
    .join("");
  const compact = matchMedia("(max-width:767px), (max-height:540px)");
  const layers = [...stack.children];
  let top,
    length,
    raf = 0,
    current = -1;
  function measure() {
    top = root.getBoundingClientRect().top + scrollY;
    length = root.offsetHeight - innerHeight;
    current = -1;
    update();
  }
  function update() {
    raf = 0;
    const flat = compact.matches || reduced.matches;
    const p = Math.min(1, Math.max(0, (scrollY - top) / length));
    const stage = flat
      ? layers.reduce(
          (index, layer, i) =>
            layer.getBoundingClientRect().top <= innerHeight * 0.5 ? i : index,
          0,
        )
      : Math.min(2, Math.floor(p * 3));
    if (!flat) root.style.setProperty("--p", p);
    if (current === stage) return;
    current = stage;
    root.dataset.stage = stage;
    rail.forEach((b, i) => {
      b.setAttribute("aria-current", i === stage ? "step" : "false");
      layers[i].inert = !flat && i !== stage;
    });
  }
  rail.forEach(
    (b, i) =>
      (b.onclick = () =>
        window.scrollTo({
          top: top + (length * (i + 0.45)) / 3,
          behavior: "smooth",
        })),
  );
  addEventListener(
    "scroll",
    () => {
      if (!raf) raf = requestAnimationFrame(update);
    },
    { passive: true },
  );
  new ResizeObserver(measure).observe(document.body);
  addEventListener("resize", measure);
  reduced.addEventListener("change", measure);
  measure();
}
