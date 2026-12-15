import { feedback } from "../assets/js/motion.js";
import { $, api, icon, dialog, esc, link } from "./api.js";
export const pages = ["Dashboard", "Upload", "Analyze", "Meetings", "Settings"];
export function palette(base = "") {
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
  feedback(
    d,
    [{ transform: "translateY(-10px) scale(.99)" }, { transform: "none" }],
    "--underline",
    "--settle",
  );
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
      ["New meeting", () => (location.href = base + "#/upload")],
      ["Toggle theme", () => $("#theme").click()],
      ["Keyboard shortcuts", help],
      ...Array.from(document.querySelectorAll(".exports a[download]"), (a) => [
        "Export " + a.textContent.trim(),
        () => a.click(),
      ]),
    ].filter(([name]) => name.toLowerCase().includes(q.toLowerCase()));
    matches.innerHTML =
      commands
        .map(
          ([name], i) =>
            `<button data-command="${i}">${highlight(name)}</button>`,
        )
        .join("") +
      pages
        .filter((p) => p.toLowerCase().includes(q.toLowerCase()))
        .map(
          (p) =>
            `<a href="${base}#/${p.toLowerCase()}">${icon(p)}<span>${highlight(p)}</span></a>`,
        )
        .join("") +
      Object.entries(groups)
        .map(([type, items]) =>
          items.length
            ? `<h3>${type}</h3>` +
              items
                .map(
                  (x) =>
                    `<a href="${base}${link(x.id)}${x.target ? "/" + x.target : ""}"><div>${highlight(x.title)}<small>${highlight(x.meeting || "")}</small></div></a>`,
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
export function help() {
  dialog(
    "Keyboard shortcuts",
    "<p>⌘ / Ctrl K &nbsp; Search and commands</p><p>↑ ↓ Enter &nbsp; Pick a result</p><p>⌘ / Ctrl Enter &nbsp; Save and analyze</p><p>? &nbsp; Shortcuts</p><p>Esc &nbsp; Close</p>",
  );
}
