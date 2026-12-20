// Pass escaped text when the label comes from a transcript.
export const checkbox = (label, checked = false) =>
  `<label class="check"><input type="checkbox" aria-label="${label}" ${checked ? "checked" : ""}><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="1" y="1" width="22" height="22"/><path pathLength="1" d="M4 10 L11 18 L26 -2"/></svg></label>`;

export const highlight = (text) =>
  `<span class="highlight"><svg aria-hidden="true" viewBox="0 0 400 25" preserveAspectRatio="none"><path pathLength="1" d="M0 14 Q180 8 396 11 L4 15 Q210 11 400 13"/></svg>${text}</span>`;
