import { checkbox, highlight } from "./ledger.js";
import { reduced } from "./motion.js";

// Transcript row = speaker, quote, optional decision/task, optional owner and date.
export const samples = [
  {
    format: "product-sync.vtt",
    summary:
      "The dashboard ships May 28 after a small beta. Nina and Sam will prepare the invitations and launch copy.",
    lines: [
      ["Nina", "Can everyone see the new dashboard?"],
      ["Leo", "Yep. Still waiting on the last two icons."],
      ["Sam", "Are we keeping the launch date?"],
      [
        "Nina",
        "Yes, we’ll launch on May 28.",
        "Launch the dashboard on May 28.",
      ],
      ["Leo", "What about the beta?"],
      ["Sam", "Support has room for fifty."],
      [
        "Nina",
        "Okay, cap the beta at 50 customers.",
        "Limit beta access to 50 customers.",
      ],
      ["Leo", "We’ve already got a waitlist."],
      [
        "Nina",
        "I’ll send the invites by May 12.",
        "Send beta invites",
        "Nina",
        "May 12",
      ],
      ["Sam", "Can you send me the latest screenshots?"],
      ["Leo", "Already in the shared folder."],
      [
        "Sam",
        "Great, I’ll finish the copy by May 16.",
        "Finish launch copy",
        "Sam",
        "May 16",
      ],
      ["Nina", "Thanks, everyone. See you Thursday."],
    ],
  },
  {
    format: "board-review.txt",
    summary:
      "The board approved a new hire and a quarterly reporting cycle. Ava will update the budget and Theo will open the role.",
    lines: [
      ["Ava", "Is everyone on the line?"],
      ["Theo", "Here. I’ve got the budget open."],
      ["Mia", "We came in under forecast."],
      ["Theo", "Could we finally hire for support?"],
      [
        "Mia",
        "Approved. One full-time support role.",
        "Approve one full-time support hire.",
      ],
      [
        "Ava",
        "I’ll update the budget by June 2.",
        "Revise the budget",
        "Ava",
        "Jun 2",
      ],
      ["Theo", "Do we have the job description?"],
      ["Mia", "Yes, same one as last month."],
      [
        "Theo",
        "I’ll post the role by June 5.",
        "Post support role",
        "Theo",
        "Jun 5",
      ],
      ["Ava", "How often should we report back?"],
      [
        "Mia",
        "Let’s move to quarterly reporting.",
        "Report to the board quarterly.",
      ],
      ["Ava", "That works. Thanks, both."],
    ],
  },
  {
    format: "client-kickoff.srt",
    summary:
      "The first delivery covers mobile only. The client will review on Fridays, with assets from Eli and a prototype from Zoe.",
    lines: [
      ["Eli", "Thanks for making the time."],
      ["Zoe", "Glad we could get everyone together."],
      ["Uma", "What’s first for the redesign?"],
      [
        "Eli",
        "Start with mobile only for phase one.",
        "Keep phase one mobile only.",
      ],
      ["Zoe", "Do you have the new brand files?"],
      [
        "Eli",
        "I’ll share the assets by July 8.",
        "Share brand files",
        "Eli",
        "Jul 8",
      ],
      ["Uma", "Great. When can we review?"],
      [
        "Zoe",
        "I’ll deliver a prototype by July 11.",
        "Deliver prototype",
        "Zoe",
        "Jul 11",
      ],
      ["Eli", "Would Fridays work for check-ins?"],
      ["Uma", "Mornings are good for me."],
      [
        "Zoe",
        "Agreed, reviews every Friday morning.",
        "Hold reviews on Friday mornings.",
      ],
      ["Eli", "Perfect. Talk soon."],
    ],
  },
];

export function demo() {
  const $ = (id) => document.getElementById(id);
  const lines = $("lines"),
    run = $("run"),
    steps = [...$("steps").children];
  let sample,
    version = 0;
  function reset() {
    version++;
    sample = samples[$("sample").selectedIndex];
    $("format").textContent = sample.format;
    lines.innerHTML = sample.lines
      .map(
        ([speaker, quote], i) =>
          `<div class="line"><time>0${Math.floor(i / 6)}:${String((i % 6) * 10).padStart(2, "0")}</time><b>${speaker}</b><span>${quote}</span></div>`,
      )
      .join("");
    lines.scrollTop = 0;
    for (const id of ["summary", "decisions", "tasks"]) $(id).replaceChildren();
    $("count").textContent = "00 entries";
    $("progress").textContent = "Choose a sample and run Resolve";
    steps.forEach((s) => (s.className = ""));
    run.disabled = false;
    run.innerHTML =
      'Resolve this <span class="arrow" aria-hidden="true">→</span>';
  }
  function link([, , title, owner, date], i) {
    if (!title) return;
    const row = lines.children[i],
      source = document.createElement("button");
    source.className = "line linked" + (owner ? " task" : "");
    source.innerHTML = row.innerHTML;
    source.dataset.link = "entry-" + i;
    source.id = "quote-" + i;
    row.replaceWith(source);
    const entry = document.createElement("button");
    entry.className = "entry";
    entry.dataset.link = source.id;
    entry.id = source.dataset.link;
    entry.innerHTML = owner
      ? `<span class="task-text">${title}</span>`
      : highlight(title);
    if (owner) {
      entry.innerHTML += `<small class="owner">${owner}</small><time class="due">${date}</time>`;
      const item = document.createElement("div");
      item.className = "item";
      item.innerHTML = checkbox("Complete: " + title);
      item.append(entry);
      $("tasks").append(item);
    } else $("decisions").append(entry);
    const count = $("entries").querySelectorAll(".entry").length;
    $("count").textContent =
      String(count).padStart(2, "0") + (count === 1 ? " entry" : " entries");
  }
  function stage(index, message) {
    steps.forEach(
      (s, i) =>
        (s.className = i === index ? "active" : i < index ? "done" : ""),
    );
    $("progress").textContent = message;
  }
  async function start() {
    reset();
    const token = version;
    const pause = (ms) =>
      new Promise((resolve) => setTimeout(resolve, reduced.matches ? 0 : ms));
    run.disabled = true;
    run.textContent = "Resolving…";
    stage(0, "Reader scanning transcript");
    for (const row of lines.children) {
      row.classList.add("scan");
      if (!reduced.matches)
        lines.scrollTop = Math.max(
          0,
          row.offsetTop - lines.offsetTop - lines.clientHeight * 0.6,
        );
      await pause(135);
      if (token !== version) return;
      row.classList.remove("scan");
    }
    stage(1, "Reader complete. Analyst finding decisions");
    $("summary").textContent = sample.summary;
    for (const tasks of [false, true]) {
      if (tasks) stage(2, "Analyst complete. Tracker assigning tasks");
      for (const [i, row] of sample.lines.entries()) {
        if (!row[2] || Boolean(row[3]) !== tasks) continue;
        await pause(650);
        if (token !== version) return;
        link(row, i);
        if (!reduced.matches)
          lines.scrollTo({
            top:
              lines.children[i].offsetTop -
              lines.offsetTop -
              lines.clientHeight * 0.4,
            behavior: "smooth",
          });
      }
    }
    stage(3, "Tracker complete. Select an entry to see its source.");
    run.innerHTML = 'Replay <span aria-hidden="true">↻</span>';
    run.disabled = false;
  }
  $("sample").onchange = reset;
  run.onclick = start;
  $("watch").onclick = () => {
    if (!run.disabled) start();
  };
  const root = $("demo");
  root.addEventListener("click", (e) => {
    const button = e.target.closest("[data-link]");
    if (!button) return;
    const target = $(button.dataset.link);
    target.focus({ preventScroll: true });
    target.scrollIntoView({
      block: "nearest",
      behavior: reduced.matches ? "instant" : "smooth",
    });
    if (!reduced.matches) target.classList.add("flash");
  });
  root.addEventListener("animationend", (e) => {
    if (e.animationName === "flash") e.target.classList.remove("flash");
  });
  for (const event of ["pointerover", "pointerout", "focusin", "focusout"]) {
    root.addEventListener(event, (e) => {
      const id = e.target.closest("[data-link]")?.dataset.link;
      if (id)
        $(id).classList.toggle(
          "paired",
          event === "pointerover" || event === "focusin",
        );
    });
  }
  reset();
}
