import { acknowledge } from "../assets/js/motion.js";
export async function api(path, method = "GET", data) {
  const form = data instanceof FormData;
  const res = await fetch("/api/" + path, {
    method,
    headers: data && !form ? { "Content-Type": "application/json" } : {},
    body: form ? data : JSON.stringify(data),
  });
  const result = await res.json();
  if (!res.ok)
    throw Error(
      typeof result.detail === "string"
        ? result.detail
        : "Check your input and try again.",
    );
  return result;
}
export const $ = (selector, root = document) => root.querySelector(selector);
export const esc = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
export const day = (d) =>
  new Date(d + "T12:00:00").toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
export const today = () => new Date().toLocaleDateString("sv-SE");
export const state = {
  meetings: [],
  jobs: [],
  status: {},
  history: { q: "", filter: "all", sort: "date" },
};
const paths = {
  forward: "M3 12h18m-7-7 7 7-7 7",
  sun: "M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5",
  calendar: "M4 5h16v16H4zM8 3v4m8-4v4M4 10h16",
  wave: "M2 10v4M6 6v12M10 3v18M14 8v8M18 5v14M22 10v4",
  person: "M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0",
  paste: "M9 5H5v16h14V5h-4M9 3h6v4H9zM9 12h6m-6 4h4",
  Dashboard: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  Upload: "M12 16V3m-5 5 5-5 5 5M4 14v6h16v-6",
  Analyze: "M10 4Q10 12 2 13Q10 14 10 22Q11 14 19 13Q11 12 10 4ZM19 2v6m-3-3h6",
  Meetings: "M5 3h10l4 4v14H5zM14 3v5h5M9 12h6M9 16h5",
  Settings:
    "M4 6h7m4 0h5M4 18h3m4 0h9M13 4a2 2 0 1 0 .01 0M9 16a2 2 0 1 0 .01 0",
  search: "M17 17l5 5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0",
  moon: "M21 14A9.5 9.5 0 0 1 10 3a9.5 9.5 0 1 0 11 11",
  plus: "M5 12h14M12 5v14",
  clock: "M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0",
  tasks: "M20 11v9H4V4h11M9 11l3 3 9-10",
  arrow: "M9 6l6 6-6 6",
  down: "M6 9l6 6 6-6",
  download: "M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4",
  check: "M4 12l5 5 11-11",
  shield: "M12 2l8 3v6q0 7-8 11-8-4-8-11V5zM9 11l2 2 4-4",
  diamond: "M12 3l9 9-9 9-9-9z",
};
export const icon = (name) =>
  `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[name]}"/></svg>`;
let timer;
export function toast(message, undo) {
  const el = $("#toast");
  el.hidden = false;
  el.textContent = message;
  acknowledge(el);
  if (undo) {
    let b = document.createElement("button");
    b.textContent = "Undo";
    b.onclick = () => {
      el.hidden = true;
      undo();
    };
    el.append(b);
  }
  clearTimeout(timer);
  timer = setTimeout(() => (el.hidden = true), 5500);
}
export function dialog(title, html) {
  const d = $("dialog");
  d.setAttribute("aria-label", title);
  d.innerHTML = `<div class="bar"><h2>${esc(title)}</h2><button aria-label="Close" id="close">×</button></div>${html}`;
  $("#close").onclick = () => d.close();
  d.showModal();
  return d;
}
export const link = (id) => `#/meetings/${id}`;
export const newButton = `<a class="primary" href="#/upload">${icon("plus")}New transcript</a>`;
export function header(title, actions = "", summary = "") {
  return `<header class="bar"><div><h1>${esc(title)}</h1>${summary ? `<p>${esc(summary)}</p>` : ""}</div>${actions}</header>`;
}

export function providerHelp() {
  const s = state.status;
  if (s.model_available) return "";
  if (s.remote || !s.host)
    return '<p class="notice">Analysis unavailable. Check the provider in <a href="#/settings">Settings</a>.</p>';
  const offline = s.status !== "online";
  return `<div class="notice"><strong>${offline ? "Ollama is offline" : "Model unavailable"}</strong>
 <p>${offline ? "Start Ollama in a terminal. You can still save and browse meetings." : "Install the configured model to analyze transcripts."}</p>
 <div class="controls"><code>${offline ? "ollama serve" : "ollama pull " + esc(s.model)}</code><button type="button" class="copy-command">Copy</button></div></div>`;
}
