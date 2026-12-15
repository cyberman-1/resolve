export const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const root = document.documentElement;
let transition;
function interrupt() {
  transition?.skipTransition();
  for (const animation of document.getAnimations()) {
    if (animation.id === "feedback") animation.cancel();
  }
}
addEventListener(
  "keydown",
  (event) => {
    if (["Meta", "Control", "Alt", "Shift"].includes(event.key)) return;
    root.dataset.keys = "";
    interrupt();
  },
  true,
);
addEventListener(
  "pointerdown",
  () => {
    delete root.dataset.keys;
    interrupt();
  },
  true,
);
reduced.addEventListener("change", interrupt);

export function canMove() {
  return !reduced.matches && !root.hasAttribute("data-keys");
}
export function feedback(node, frames, time = "--fast", curve = "--out") {
  if (!node?.animate || !canMove()) return;
  const tokens = getComputedStyle(root);
  node.animate(frames, {
    id: "feedback",
    duration: parseFloat(tokens.getPropertyValue(time)),
    easing: tokens.getPropertyValue(curve).trim(),
  });
}

export function changeView(kind, update) {
  if (!canMove() || !document.startViewTransition || document.hidden) {
    update();
    return;
  }
  transition?.skipTransition();
  delete root.dataset.live;
  root.dataset.turn = kind;
  const next = document.startViewTransition(() => {
    // Retire only the old paper. A captured new root would swallow clicks.
    if (transition === next) root.dataset.live = "";
    update();
  });
  transition = next;
  next.ready.catch(() => {}); // Input may skip the snapshot.
  const cleanup = () => {
    if (next === transition) {
      transition = null;
      delete root.dataset.turn;
      delete root.dataset.live;
    }
  };
  next.finished.then(cleanup, cleanup);
  return next.updateCallbackDone;
}
export function switchTheme(value, after) {
  window.preference("appearance", value);
  changeView("ink", () => {
    window.applyTheme(value);
    after?.();
  });
}

// Record geometry before replacing rows. Read all final positions before
// writing any transforms, including during an interrupted sort.
export function rememberRows(root, { sorting = false } = {}) {
  const first = new Map();
  if (canMove()) {
    for (const row of root.children) {
      if (row.id) first.set(row.id, row.getBoundingClientRect().top);
    }
  }
  return () => {
    if (!first.size || !canMove()) return;
    const moves = [];
    for (const row of root.children) {
      if (!first.has(row.id)) continue;
      const rect = row.getBoundingClientRect();
      const delta = first.get(row.id) - rect.top;
      if (!delta || rect.bottom < 0 || rect.top > innerHeight) continue;
      // A task may travel many screens past newly inserted group headings.
      // Preserve the full inverse for a sort when both positions are visible.
      const full =
        sorting && rect.bottom + delta > 0 && rect.top + delta < innerHeight;
      const shift = full
        ? delta
        : Math.sign(delta) * Math.min(Math.abs(delta), rect.height * 0.16);
      moves.push({ row, shift, full });
    }
    for (const { row, shift, full } of moves) {
      feedback(
        row,
        [
          { transform: `translateY(${shift}px)`, opacity: full ? 1 : 0.55 },
          { transform: "none", opacity: 1 },
        ],
        full ? "--underline" : "--fast",
      );
    }
  };
}
