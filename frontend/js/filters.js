import { $, icon, esc } from "./api.js";

export function segments(root, label, options, current, onChange) {
  root.classList.add("segments");
  root.setAttribute("role", "group");
  root.setAttribute("aria-label", label);
  root.innerHTML = options
    .map((text) => `<button type="button">${esc(text)}</button>`)
    .join("");
  function select(value) {
    for (const b of root.children)
      b.setAttribute("aria-pressed", b.textContent === value);
  }
  select(current);
  root.onclick = (e) => {
    const button = e.target.closest("button");
    if (button) {
      select(button.textContent);
      onChange(button.textContent);
    }
  };
  return select;
}

export function picker(root, label, choices, value, onChange, glyph) {
  root.classList.add("picker");
  root.innerHTML = `<button type="button" popovertarget="${root.id}-options">${glyph ? icon(glyph) : ""}<span></span>${icon("down")}</button>
 <div class="options" popover id="${root.id}-options" role="group" aria-label="${esc(label)}"></div>`;
  const trigger = $("button", root),
    panel = $(".options", root);
  panel.innerHTML = choices
    .map(
      ([, name]) =>
        `<button type="button">${esc(name)}${icon("check")}</button>`,
    )
    .join("");
  function set(key) {
    const name = choices.find(([k]) => k === key)[1];
    $("span", trigger).textContent = name;
    trigger.setAttribute("aria-label", label + ", " + name);
    choices.forEach(([k], i) =>
      panel.children[i].setAttribute("aria-pressed", k === key),
    );
  }
  set(value);
  panel.ontoggle = (e) => {
    if (e.newState !== "open") return;
    const rect = trigger.getBoundingClientRect();
    panel.style.left =
      Math.max(10, Math.min(rect.left, innerWidth - panel.offsetWidth - 10)) +
      "px";
    panel.style.top =
      (rect.bottom + panel.offsetHeight + 16 > innerHeight
        ? Math.max(8, rect.top - panel.offsetHeight - 6)
        : rect.bottom + 6) + "px";
    $("[aria-pressed=true]", panel).focus({ preventScroll: true });
  };
  panel.onkeydown = (e) => {
    if (!["ArrowDown", "ArrowUp"].includes(e.key)) return;
    e.preventDefault();
    const buttons = [...panel.children];
    buttons[
      (buttons.indexOf(document.activeElement) +
        (e.key === "ArrowDown" ? 1 : -1) +
        buttons.length) %
        buttons.length
    ].focus();
  };
  choices.forEach(
    ([key], i) =>
      (panel.children[i].onclick = () => {
        set(key);
        panel.hidePopover();
        trigger.focus({ preventScroll: true });
        onChange(key);
      }),
  );
  return set;
}
