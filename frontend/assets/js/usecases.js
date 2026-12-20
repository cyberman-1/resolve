import { reduced } from "./motion.js";
const examples = [
  [
    "Product teams",
    "Which date did we actually agree on?",
    "May 21 is just the beta. Let’s launch on the 28th. Nina, send invites by the 12th.",
    "Launch on May 28.",
    "Nina · Send invites · May 12",
    "An unreleased roadmap stays inside the product team.",
  ],
  [
    "Legal",
    "One clause can change the deal.",
    "Keep the liability cap. I’ll send the revised draft by Friday.",
    "Retain the liability cap.",
    "Rae · Send revised draft · Friday",
    "Privileged discussions can be reviewed without uploading the call to a transcription service.",
  ],
  [
    "Healthcare",
    "Who owns the handoff?",
    "Let’s move handoff to 7 a.m. Jo, can you update the rota today?",
    "Start handoff at 7 a.m.",
    "Jo · Update rota · Today",
    "Local processing keeps sensitive shift discussions off third-party servers.",
  ],
  [
    "Consulting",
    "Scope changes mid-call.",
    "Phase one is mobile only. Eli will send us the brand files by July 8.",
    "Limit phase one to mobile.",
    "Eli · Share brand files · Jul 8",
    "Client plans stay on your machine, even when you work across accounts.",
  ],
  [
    "Boards",
    "What made it into the minutes?",
    "We approve one support hire. I’ll update the budget by June 2.",
    "Approve one support hire.",
    "Ava · Update budget · Jun 2",
    "Budget discussions and hiring plans stay private until you choose to share them.",
  ],
];
export function cases() {
  const list = document.querySelector("#uses [role=tablist]"),
    panel = document.querySelector("#case");
  list.innerHTML =
    examples
      .map(
        ([name], i) =>
          `<button role="tab" id="tab-${i}" aria-controls="case">${name}</button>`,
      )
      .join("") + "<i></i>";
  const buttons = [...list.querySelectorAll("button")];
  let selected = 0;
  function move() {
    const b = buttons[selected];
    list.lastChild.style.transform = `translate(${b.offsetLeft}px,${b.offsetTop + b.offsetHeight - 3}px) scaleX(${b.offsetWidth})`;
  }
  function show(index) {
    selected = index;
    buttons.forEach((b, i) => {
      b.tabIndex = i === index ? 0 : -1;
      b.setAttribute("aria-selected", i === index);
    });
    const [, title, quote, decision, task, privacy] = examples[index];
    panel.tabIndex = 0;
    panel.setAttribute("aria-labelledby", buttons[index].id);
    panel.innerHTML = `<div><h3>${title}</h3><blockquote>“${quote}”</blockquote></div><div><span class="mono">Decision</span><p>${decision}</p><span class="mono">Action item</span><p>${task}</p><p class="why">${privacy}</p></div>`;
    if (!reduced.matches)
      panel.animate(
        [
          { opacity: 0, transform: "translateY(10px)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 330 },
      );
    move();
  }
  buttons.forEach((b, i) => (b.onclick = () => show(i)));
  list.onkeydown = (e) => {
    const n = buttons.length;
    const index = {
      ArrowRight: (selected + 1) % n,
      ArrowLeft: (selected + n - 1) % n,
      Home: 0,
      End: n - 1,
    }[e.key];
    if (index === undefined) return;
    e.preventDefault();
    show(index);
    buttons[index].focus();
  };
  show(0);
  new ResizeObserver(move).observe(list);
  document.fonts.ready.then(move);
}
