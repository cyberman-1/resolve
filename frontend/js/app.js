import { changeView, switchTheme } from "../assets/js/motion.js";
import {
  $,
  api,
  esc,
  icon,
  header,
  state,
  toast,
  providerHelp,
} from "./api.js";
import { segments } from "./filters.js";
import { dashboard } from "./dashboard.js";
import { analyze, active, trackJobs } from "./analyze.js";

import { palette, help, pages } from "./palette.js";
const main = $("main");
$("nav").innerHTML = pages
  .map(
    (p) =>
      `<a href="#/${p.toLowerCase()}">${icon(p)}${p}${p === "Analyze" ? '<span id="pending"></span>' : ""}</a>`,
  )
  .join("");
$("#search [data-icon]").outerHTML = icon("search");
$("#theme").insertAdjacentHTML("afterbegin", icon("moon") + icon("sun"));
function theme(value) {
  switchTheme(value);
  // The header toggle can also change the selection while Settings is open.
  for (const button of document.querySelectorAll("#mode button"))
    button.setAttribute("aria-pressed", button.textContent.toLowerCase() === value);
}
$("#theme").onclick = () =>
  theme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");
function appearance() {
  segments(
    $("#mode"),
    "Appearance",
    ["Light", "Dark", "System"],
    (window.preference("appearance") || "system").replace(/^./, (c) =>
      c.toUpperCase(),
    ),
    (v) => theme(v.toLowerCase()),
  );
}
function settings() {
  const focusId = main.contains(document.activeElement)
    ? document.activeElement.id
    : "";
  const s = state.status;
  main.innerHTML =
    header(
      "Settings",
      "",
      `${s.label} · Webhook ${s.webhook ? "enabled" : "disabled"}`,
    ) +
    `<section class="sheet">
 <div class="bar"><h2>Appearance</h2><div id="mode"></div></div>
 <hr><h2>Analysis provider</h2><p><code>${esc(s.label)} · ${esc(s.host)} · ${esc(s.model)}</code></p>${providerHelp()}
 <p>${s.remote ? "Remote analysis is blocked. Use local Ollama." : "Transcripts stay in local SQLite storage. Analysis uses the local Ollama server."}</p>
 ${s.available_models?.length ? `<label>Model for new runs <select id="model"><option value="">Server default</option>${s.available_models.map((name) => `<option ${window.preference("model") === name ? "selected" : ""}>${esc(name)}</option>`).join("")}</select></label>` : ""}
 <button id="refresh">Check connection</button>
 <hr><h2>Webhook</h2><p>${s.webhook ? "Send reports manually to " + esc(s.webhook) + " from Export." : "Disabled. Set WEBHOOK_URL on the server to enable manual report delivery."}</p>
 ${s.webhook ? `<button id="fire">Test local webhook</button><p>${s.signed ? "HMAC signing enabled" : "Signing disabled"}</p><ol>${(s.deliveries || []).map((x) => `<li>${esc(x.time)} · Attempt ${x.attempt} · HTTP ${x.status || "unavailable"}</li>`).join("")}</ol>` : ""}
 <hr><h2>Storage</h2><p><code>${esc(s.database || "Check server settings")}</code></p>
 <hr><h2>Keyboard shortcuts</h2><p>Search <kbd>⌘ / Ctrl K</kbd> &nbsp; Save &amp; Analyze <kbd>⌘ / Ctrl Enter</kbd> &nbsp; Close <kbd>Esc</kbd></p></section>`;
  appearance();
  if (focusId) document.getElementById(focusId)?.focus({ preventScroll: true });
  if ($("#model"))
    $("#model").onchange = (e) => {
      window.preference("model", e.target.value);
      connection().then(() => {
        if ($("#model")) settings();
      });
      toast("Model preference saved");
    };
  if ($("#fire"))
    $("#fire").onclick = async (e) => {
      e.target.disabled = true;
      try {
        await api("meetings/webhook/test", "POST");
        toast("Test delivered");
      } catch (err) {
        toast(err.message);
      }
      await connection();
      if ($("#fire")) settings();
    };
  $("#refresh").onclick = async () => {
    await connection();
    if ($("#refresh")) settings();
    toast("Connection checked");
  };
}
async function connection() {
  try {
    state.status = await api("ai/status");
  } catch {
    state.status = { status: "offline" };
  }
  const s = state.status,
    el = $("#connection");
  const selected = window.preference("model");
  if (selected && s.available_models?.includes(selected)) {
    s.model = selected;
    s.model_available = true;
    s.selected = selected;
  }
  el.className = s.model_available ? "success" : "muted";
  s.label =
    (s.remote ? "Remote" : "Local") +
    " AI " +
    (s.model_available
      ? "ready"
      : s.status === "online"
        ? "needs setup"
        : "offline");
  const label = s.remote ? "Remote AI" : !s.host ? "Unavailable" : "Local AI";
  const detail = s.model_available
    ? s.model
    : s.status === "online"
      ? "Setup needed"
      : "Offline";
  el.title = [s.label, s.host, s.model].filter(Boolean).join(" · ");
  el.setAttribute("aria-description", el.title + " · Settings");
  el.innerHTML = `<span class="status mono">${label}</span> <small>${esc(detail)}</small>`;
  // Keep keyboard focus on the copy button during a routine status refresh.
  const help = providerHelp();
  document.querySelectorAll("[data-provider]").forEach((node) => {
    if (node.innerHTML !== help) node.innerHTML = help;
  });
}
let version = 0,
  update;
async function route() {
  $("dialog").close();
  const current = ++version;
  update = null;
  const [, page = "dashboard", id, target] = location.hash.split("/");
  $("nav")
    .querySelectorAll("a")
    .forEach((a) =>
      a.setAttribute("aria-current", a.hash === "#/" + page ? "page" : "false"),
    );
  // Never hold a transition snapshot open while waiting for the network.
  const loading = () => {
    if (current !== version) return;
    main.innerHTML =
      '<div class="skeleton" role="status" aria-label="Loading"></div>';
    main.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  };
  const timer = setTimeout(loading, 180);
  if (!main.children.length) loading();
  try {
    const [list, jobs, data, view] = await Promise.all([
      api("meetings/history"),
      api("ai/jobs"),
      page === "dashboard"
        ? api("dashboard/actions")
        : page === "meetings" && id
          ? api("meetings/" + Number(id))
          : null,
      page === "meetings"
        ? id
          ? import("./meeting.js")
          : import("./history.js")
        : page === "upload"
          ? import("./upload.js")
          : null,
      page === "dashboard" || (page === "meetings" && !id) ? null : initial,
    ]);
    if (current !== version) return;
    clearTimeout(timer);
    const entering = page === "meetings" && id && !target;
    const previous = $(".meeting-head h1");
    const returning = page === "meetings" && !id && previous;
    const oldTitle = entering
      ? main.querySelector(`a[href="#/meetings/${Number(id)}"] .meeting-name`)
      : returning
        ? previous
        : null;
    const key = returning ? previous.dataset.meeting : Number(id);
    const shared =
      oldTitle &&
      oldTitle.getBoundingClientRect().bottom > 0 &&
      oldTitle.getBoundingClientRect().top < innerHeight;
    // A previously returned list can still contain its last shared title.
    main.querySelector(".shared-title")?.classList.remove("shared-title");
    if (shared) oldTitle.classList.add("shared-title");
    const paint = () => {
      if (current !== version) return;
      main.focus({ preventScroll: true });
      window.scrollTo(0, 0);
      state.meetings = list.sort((a, b) =>
        b.meeting_date.localeCompare(a.meeting_date),
      );
      state.jobs = jobs;
      state.updateAction = null;
      trackJobs(jobs);
      $("#pending").textContent =
        list.filter((m) => !m.has_summary).length || "";
      switch (page) {
        case "dashboard":
          dashboard(main, data);
          break;
        case "upload":
          view.upload(main, id);
          break;
        case "analyze":
          update = analyze(main, id);
          break;
        case "meetings":
          id ? view.meeting(main, data, target) : view.historyPage(main);
          break;
        case "settings":
          settings();
          break;
        default:
          location.hash = "/dashboard";
      }
      if (shared) {
        const nextTitle = entering
          ? $(".meeting-head h1")
          : main.querySelector(`a[href="#/meetings/${key}"] .meeting-name`);
        if (nextTitle) nextTitle.classList.add("shared-title");
      }
    };
    if (shared) await changeView("route", paint);
    else paint();
  } catch (e) {
    clearTimeout(timer);
    if (current !== version) return;
    main.innerHTML = `<section class="empty"><h1>Couldn’t load this view</h1><p role="alert"><code>${esc(e.message)}</code></p><button class="primary">Retry</button><a href="#/meetings">Meeting archive</a></section>`;
    $("button", main).onclick = route;
  }
}
const initial = connection();
setInterval(connection, 30000);
setInterval(async () => {
  if (!state.jobs.some(active)) return;
  try {
    const jobs = await api("ai/jobs");
    if (JSON.stringify(jobs) !== JSON.stringify(state.jobs)) {
      state.jobs = jobs;
      trackJobs(jobs);
      update?.();
      if (!jobs.some(active)) {
        $("#pending").textContent =
          (await api("meetings/history?status=pending")).length || "";
        if (
          !update &&
          ["", "#/dashboard", "#/meetings"].includes(location.hash)
        )
          route();
      }
    }
  } catch {
    toast("Reconnecting to Resolve…");
  }
}, 1200);
$(".skip").onclick = (e) => {
  e.preventDefault();
  main.focus();
};
window.onhashchange = (event) => {
  if (state.unsavedUpload?.() && !confirm("Discard your unsaved transcript changes?")) {
    history.replaceState(null, "", event.oldURL);
    return;
  }
  state.unsavedUpload = null;
  route();
};
window.addEventListener("beforeunload", (event) => {
  if (!state.unsavedUpload?.()) return;
  event.preventDefault();
  event.returnValue = true;
});
route();
$("#search").onclick = () => palette();
document.addEventListener("dragover", (e) => {
  if (e.dataTransfer.types.includes("Files")) e.preventDefault();
});
document.addEventListener("drop", (e) => {
  if (!e.dataTransfer.files.length || e.defaultPrevented) return;
  e.preventDefault();
  if ($("dialog").open) return;
  if ($("#drop")) {
    const input = $("#drop input");
    $(".tabs button").click();
    input.files = e.dataTransfer.files;
    input.dispatchEvent(new Event("change"));
  } else {
    state.draft = { file: e.dataTransfer.files[0] };
    location.hash = "/upload";
  }
});
document.onkeydown = (e) => {
  if ($("dialog").open) return;
  if (e.key === "?" && !e.target.matches("input,textarea,select"))
    return help();
  if (
    ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") ||
    (e.key === "/" && !e.target.matches("input,textarea,select"))
  ) {
    e.preventDefault();
    palette();
  }
};

main.addEventListener("click", async (e) => {
  const button = e.target.closest(".copy-command");
  if (!button) return;
  try {
    await navigator.clipboard.writeText(
      button.previousElementSibling.textContent,
    );
    toast("Command copied");
  } catch {
    toast("Select the command to copy it.");
  }
});
