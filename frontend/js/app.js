import {
  $,
  api,
  dialog,
  esc,
  icon,
  header,
  state,
  toast,
  link,
  providerHelp,
} from "./api.js";
import { segments } from "./filters.js";
import { dashboard } from "./dashboard.js";
import { upload } from "./upload.js";
import { analyze, active, trackJobs } from "./analyze.js";
import { historyPage } from "./history.js";
import { meeting } from "./meeting.js";

const main = $("main"),
  pages = ["Dashboard", "Upload", "Analyze", "Meetings", "Settings"];
$("nav").innerHTML = pages
  .map(
    (p) =>
      `<a href="#/${p.toLowerCase()}">${icon(p)}${p}${p === "Analyze" ? '<span id="pending"></span>' : ""}</a>`,
  )
  .join("");
$("#search").insertAdjacentHTML("afterbegin", icon("search"));
$("#theme").insertAdjacentHTML("afterbegin", icon("moon") + icon("sun"));
function theme(value) {
  window.preference("appearance", value);
  window.applyTheme(value);
  if ($("#mode")) appearance();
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
  const focusId = main.contains(document.activeElement) ? document.activeElement.id : "";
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
  const label = s.remote ? "Remote AI" : !s.host ? "Unavailable" : "100% local";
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
  main.innerHTML =
    '<div class="skeleton" role="status" aria-label="Loading"></div>';
  main.focus({ preventScroll: true });
  window.scrollTo(0, 0);
  try {
    const [list, jobs, data] = await Promise.all([
      api("meetings/history"),
      api("ai/jobs"),
      page === "dashboard"
        ? api("dashboard/actions")
        : page === "meetings" && id
          ? api("meetings/" + Number(id))
          : null,
      page === "dashboard" || (page === "meetings" && !id) ? null : initial,
    ]);
    if (current !== version) return;
    state.meetings = list.sort((a, b) =>
      b.meeting_date.localeCompare(a.meeting_date),
    );
    state.jobs = jobs;
    trackJobs(jobs);
    $("#pending").textContent = list.filter((m) => !m.has_summary).length || "";
    switch (page) {
      case "dashboard":
        dashboard(main, data);
        break;
      case "upload":
        upload(main, id);
        break;
      case "analyze":
        update = analyze(main, id);
        break;
      case "meetings":
        id ? meeting(main, data, target) : historyPage(main);
        break;
      case "settings":
        settings();
        break;
      default:
        location.hash = "/dashboard";
    }
  } catch (e) {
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
window.onhashchange = route;
route();
function palette() {
  const d = dialog(
    "Search Resolve",
    '<input type="search" aria-label="Search Resolve" placeholder="Search meetings, decisions and actions"><div id="matches"></div>',
  );
  const input = $("input", d),
    matches = $("#matches");
  let index = 0,
    links = [],
    seq = 0;
  input.focus();
  async function find() {
    links = [];
    const id = ++seq,
      q = input.value.trim();
    const groups = await api("dashboard/search?q=" + encodeURIComponent(q));
    if (id !== seq) return;
    function highlight(text) {
      const i = text.toLowerCase().indexOf(q.toLowerCase());
      return !q || i < 0
        ? esc(text)
        : esc(text.slice(0, i)) +
            "<mark>" +
            esc(text.slice(i, i + q.length)) +
            "</mark>" +
            esc(text.slice(i + q.length));
    }
    const commands = [
      ["New meeting", () => (location.hash = "/upload")],
      ["Toggle theme", () => $("#theme").click()],
      ["Keyboard shortcuts", help],
      ...Array.from(document.querySelectorAll(".exports a[download]"), (a) => [
        "Export " + a.textContent.trim(),
        () => a.click(),
      ]),
    ].filter(([name]) => name.toLowerCase().includes(q.toLowerCase()));
    matches.innerHTML =
      commands
        .map(([name], i) => `<button data-command="${i}">${esc(name)}</button>`)
        .join("") +
      pages
        .filter((p) => p.toLowerCase().includes(q.toLowerCase()))
        .map((p) => `<a href="#/${p.toLowerCase()}">${icon(p)}${p}</a>`)
        .join("") +
      Object.entries(groups)
        .map(([type, items]) =>
          items.length
            ? `<h3>${type}</h3>` +
              items
                .map(
                  (x) =>
                    `<a href="${link(x.id)}${x.target ? "/" + x.target : ""}"><div>${highlight(x.title)}<small>${esc(x.meeting)}</small></div></a>`,
                )
                .join("")
            : "",
        )
        .join("");
    matches.querySelectorAll("button").forEach(
      (b, i) =>
        (b.onclick = () => {
          d.close();
          commands[i][1]();
        }),
    );
    links = matches.querySelectorAll("a,button");
    index = 0;
    if (!links.length) matches.textContent = "No matches. Try another phrase.";
    else links[0].classList.add("selected");
  }
  matches.onclick = (e) => {
    if (e.target.closest("a")) d.close();
  };
  input.oninput = () => find().catch((e) => (matches.textContent = e.message));
  input.onkeydown = (e) => {
    if (e.key === "Escape") {
      e.preventDefault();
      d.close();
      return;
    }
    if (e.key === "Enter") links[index]?.click();
    if (links.length && ["ArrowUp", "ArrowDown"].includes(e.key)) {
      e.preventDefault();
      links[index].classList.remove("selected");
      index =
        (index + (e.key === "ArrowUp" ? -1 : 1) + links.length) % links.length;
      links[index].classList.add("selected");
      links[index].scrollIntoView({ block: "nearest" });
    }
  };
  input.oninput();
}
$("#search").onclick = palette;
function help() {
  dialog(
    "Keyboard shortcuts",
    "<p>⌘ / Ctrl K &nbsp; Search and commands</p><p>↑ ↓ Enter &nbsp; Pick a result</p><p>⌘ / Ctrl Enter &nbsp; Save and analyze</p><p>? &nbsp; Shortcuts</p><p>Esc &nbsp; Close</p>",
  );
}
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
