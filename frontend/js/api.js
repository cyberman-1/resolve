import { feedback } from "../assets/js/motion.js";
import { icon } from "../assets/js/icons.js";
export { icon };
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
// Reuse the locale formatter across dates in the ledger.
const dateLabel = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
});
export const day = (d) => {
  const value = new Date(d + "T12:00:00");
  return Number.isNaN(value.getTime()) ? "Invalid date" : dateLabel.format(value);
};
export const today = () => new Date().toLocaleDateString("sv-SE");
export const state = {
  meetings: [],
  jobs: [],
  status: {},
  history: { q: "", filter: "all", sort: "date" },
};
let timer;
export function toast(message, undo) {
  const el = $("#toast");
  el.hidden = false;
  feedback(el, [
    { transform: "translateY(8px)", opacity: 0.4 },
    { transform: "none", opacity: 1 },
  ]);
  el.textContent = message;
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
  const dismiss = () => {
    if (!el.matches(":focus-within, :hover")) el.hidden = true;
    else timer = setTimeout(dismiss, 1000);
  };
  timer = setTimeout(dismiss, 5500);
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
 ${offline && (s.docker || s.host === "host.docker.internal") ? "<p>Run Ollama on the host. In Docker, set OLLAMA_BASE_URL to <code>http://host.docker.internal:11434</code> and recreate the container. Check that Docker can reach the host without exposing Ollama to your network.</p>" : ""}
 <div class="controls"><code>${offline ? "ollama serve" : "ollama pull " + esc(s.model)}</code><button type="button" class="copy-command">Copy</button></div>${location.hash === "#/settings" ? "" : '<a href="#/settings">Check connection in Settings</a>'}</div>`;
}
