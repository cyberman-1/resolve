import { $, api, dialog, esc, toast } from "./api.js";

export function sourceLines(m) {
  return m.cues?.length
    ? m.cues
    : (m.transcript || "")
        .split("\n")
        .filter((t) => t.trim())
        .map((text) => ({ text }));
}

export function controls(m, key, action, lines) {
  const ref = m.notes?.refs?.[key] || {};
  const line =
    Number.isInteger(ref.line) &&
    ref.line > 0 &&
    lines[ref.line - 1]?.text?.trim()
      ? ref.line
      : null;
  const verified = line && ref.verified === true;
  const unassigned =
    action &&
    (!action.assignee ||
      /^(tbd|unknown|unassigned|someone|team)$/i.test(action.assignee));
  // Human verification and automated checks have distinct meanings.
  // Older archives have only a suggested line, with no checked quote.
  const checked =
    line && ref.quote === lines[line - 1].text && Array.isArray(ref.reasons);
  const reasons = checked
    ? ref.reasons
    : [
        unassigned && "Owner missing",
        action && !action.due_date && "Date missing",
        !line ? "No source" : !verified && "Check source",
      ].filter(Boolean);
  const reason = reasons.map(esc).join(" · ");
  return `<span class="review-tools">
 ${action ? "" : `<span class="decision-state">${esc(ref.status || "proposed")}</span>`}
 ${line ? `<button data-line="${Number(line)}" aria-controls="transcript">${verified ? '<svg class="proof-mark" aria-hidden="true"><use href="/assets/img/proof.svg#verified"/></svg><span class="sr">Verified source </span>Line' : "Suggested"} ${String(line).padStart(2, "0")}</button>` : ""}
 <button class="${reason ? "flag" : ""}" data-edit="${key}">${reason ? "Needs review · " + reason : "Edit"}</button></span>`;
}

export function editRecord(m, key, lines, onSave) {
  const kind = key[0],
    id = Number(key.slice(1));
  const a = kind === "a" ? m.action_items.find((x) => x.id === id) : null;
  const ref = m.notes?.refs?.[key] || {};
  const t = a?.title ?? m.summary.key_decisions[id];
  const d = dialog(
    a ? "Review action" : "Review decision",
    `<form id="review">
 <label>Wording<input name="title" required maxlength="300" value="${esc(t)}"></label>
 ${
   a
     ? `<div class="fields"><label>Owner<input name="assignee" maxlength="100" value="${esc(a.assignee)}"></label><label>Due date<input name="due_date" type="date" value="${esc(a.due_date)}"></label></div>`
     : `<label>Status<select name="status">${["proposed", "decided", "reversed"].map((v) => `<option ${v === (ref.status || "proposed") ? "selected" : ""}>${v}</option>`).join("")}</select></label>`
 }
 <label>Source line (saving verifies this line)<input name="line" type="number" min="1" max="${lines.length}" value="${Number.isInteger(ref.line) && lines[ref.line - 1] ? ref.line : ""}"></label>
 <blockquote></blockquote><p role="alert"></p>
 <button class="primary">Save review</button></form>`,
  );
  const f = $("form", d),
    num = f.elements.line;
  num.oninput = () => {
    $("blockquote", f).textContent =
      lines[num.value - 1]?.text || "No line selected";
  };
  num.oninput();
  f.onsubmit = async (e) => {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(f));
    body.revision = m.revision;
    body.line = Number(body.line) || null;
    if (a && !body.due_date) body.due_date = null;
    const button = $("button", f);
    button.disabled = true;
    try {
      const updated = await api(
        "meetings/" + m.id + "/review/" + kind + "/" + id,
        "PATCH",
        body,
      );
      if (!f.isConnected || !d.open) return;
      d.close();
      onSave(updated);
      toast("Review saved");
    } catch (err) {
      $("p", f).textContent = err.message;
      button.disabled = false;
    }
  };
}

export function issues(m) {
  const notes = m.notes || {};
  const list = [...(notes.questions || []), ...(notes.risks || [])];
  const skipped = notes.unsupported || [];
  const questions = list.length
    ? `<section class="sheet"><div class="bar section-head"><h2><span aria-hidden="true">04</span>Questions &amp; risks</h2></div>${list.map((q) => `<p class="question">${esc(q)}</p>`).join("")}</section>`
    : "";
  if (!skipped.length) return questions;
  return questions + `<section class="sheet" id="unsupported">
    <div class="bar section-head"><h2>Unsupported</h2><code>${skipped.length}</code></div>
    <p>These suggestions lack a unique supporting commitment. They stay out of the decision log, tasks and calendar.</p>
    <ul>${skipped.map((item) => `<li><small>${item.kind === "action" ? "Action" : "Decision"} · ${esc(item.reasons.join(" · "))}</small>${esc(item.title)}</li>`).join("")}</ul>
    </section>`;
}
