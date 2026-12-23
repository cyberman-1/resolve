import { feedback } from "../assets/js/motion.js";
import { $, api, esc, icon, header, today, state, toast, link } from "./api.js";
import { start } from "./analyze.js";
export function upload(main, sample) {
  main.innerHTML =
    header("New transcript", "", "Upload a file or paste meeting notes.") +
    `<form class="sheet">
 <div class="fields"><label>Meeting title<input name="title" placeholder="Weekly project review" maxlength="200" required></label><label>Meeting date<input type="date" name="meeting_date" value="${today()}" required></label></div>
 <div class="bar"><div class="tabs"><button type="button" aria-pressed="true">Upload file</button><button type="button" aria-pressed="false">Paste text</button></div><button type="button" class="plain" id="sample">Try a sample transcript</button></div>
 <label id="drop"><input type="file" name="file" accept=".txt,.srt,.vtt,.docx,.md" required>${icon("Upload")}<strong id="filename"></strong><strong>Drop your transcript here</strong><span>Choose a file</span><small>TXT, MD, DOCX, VTT or SRT · Up to 2 MB</small><span>Replace file</span><code id="file-info"></code></label>
 <textarea aria-label="Transcript" name="transcript" disabled hidden required minlength="10" placeholder="Paste your meeting notes or transcript…"></textarea>
 <div class="bar"><code id="count"></code><button type="button" class="plain" id="remove" hidden>Remove file</button></div>
 <p id="error" class="danger" role="alert"></p>
 <div class="bar"><span class="muted">${icon("shield")} ${state.status.remote ? "Remote analysis blocked for " + esc(state.status.host) : "Saves to this device"}</span>
 <div class="controls"><button>Save only</button><button class="primary">${icon("Analyze")}Save &amp; Analyze</button></div></div>
 <details hidden><summary>Preview transcript</summary><pre></pre></details>
 </form>`;
  const form = $("form"),
    { title, file, transcript } = form.elements,
    zone = $("#drop"),
    tabs = $(".tabs").children,
    remove = $("#remove"),
    error = $("#error");
  const sampleTitle = "Weekly project review";
  const sampleText =
    "Alice: We agreed to keep the meeting archive in SQLite.\nBob: I'll share the API documentation by Friday.\nCharlie: I'll review the login issue today.";
  let suggestedTitle = "";
  function suggestTitle(value) {
    if (!title.value || title.value === suggestedTitle) {
      title.value = value;
      suggestedTitle = value;
    }
  }
  title.oninput = () => {
    suggestedTitle = null;
  };
  function hasEdits() {
    return (
      (title.value !== "" && title.value !== suggestedTitle) ||
      (transcript.value !== "" && transcript.value !== sampleText)
    );
  }
  const date = form.elements.meeting_date;
  const unsaved = () => hasEdits() || date.value !== date.defaultValue;
  state.unsavedUpload = unsaved;
  function mode(paste) {
    tabs[0].setAttribute("aria-pressed", !paste);
    tabs[1].setAttribute("aria-pressed", paste);
    zone.hidden = file.disabled = paste;
    transcript.hidden = transcript.disabled = !paste;
    if (paste) suggestTitle(transcript.value === sampleText ? sampleTitle : "");
    error.textContent = "";
    stats();
  }
  function count(text) {
    const n = text.trim() ? text.trim().split(/\s+/).length : 0;
    $("#count").textContent =
      `${n} word${n === 1 ? "" : "s"}   ~${Math.ceil(n / 140)} min`;
  }
  async function stats() {
    $("details").hidden = true;
    remove.hidden = file.disabled || !file.files.length;
    if (file.disabled) return count(transcript.value);
    const f = file.files[0];
    $("#count").textContent = "";
    $("#filename").textContent = f?.name || "";
    $("#file-info").textContent = "";
    zone.classList.toggle("has-file", !!f);
    if (!f) return suggestTitle("");
    if (!/\.(txt|vtt|srt|md|docx)$/i.test(f.name) || f.size > 2000000) {
      file.value = "";
      stats();
      error.textContent = "Choose a TXT, MD, DOCX, VTT or SRT file under 2 MB.";
      return;
    }
    error.textContent = "";
    feedback(
      $("#filename"),
      [
        { transform: "translateY(-14px) scale(.96)" },
        { transform: "translateY(3px) scaleY(.87)", offset: 0.46 },
        { transform: "none" },
      ],
      "--underline",
    );
    suggestTitle(f.name.replace(/\.[^.]+$/, "").slice(0, 200));
    if (/\.docx$/i.test(f.name)) {
      $("#file-info").textContent = "Document text will appear after saving.";
      return;
    }
    const text = await f.text();
    if (!form.isConnected || f !== file.files[0] || file.disabled) return;
    const lines =
      text.split(/\r\n|\r|\n/).length - Number(/[\n\r]$/.test(text));
    $("#file-info").textContent =
      `${f.size < 1024 ? f.size + " B" : (f.size / 1024).toFixed(1) + " KB"} · ${lines} line${lines === 1 ? "" : "s"}`;
    $("details").hidden = false;
    $("pre", form).textContent = text.slice(0, 1600);
    if (/\.(txt|md)$/i.test(f.name)) count(text);
    else {
      const ends = [...text.matchAll(/-->\s*([\d:]+)[,.]/g)];
      const seconds = ends
        .at(-1)?.[1]
        .split(":")
        .reduce((a, b) => a * 60 + Number(b), 0);
      $("#count").textContent = seconds
        ? `${ends.length} cue${ends.length === 1 ? "" : "s"}   ${Math.ceil(seconds / 60)} min`
        : "Check subtitle timing";
    }
  }
  zone.ondragover = (e) => {
    e.preventDefault();
    zone.classList.add("dragging");
  };
  zone.ondragleave = (e) => {
    if (!zone.contains(e.relatedTarget)) zone.classList.remove("dragging");
  };
  zone.ondrop = (e) => {
    e.preventDefault();
    zone.classList.remove("dragging");
    const first = e.dataTransfer.files[0];
    if (first) choose(first);
  };
  function choose(selected) {
    const transfer = new DataTransfer();
    transfer.items.add(selected);
    file.files = transfer.files;
    stats();
  }
  tabs[0].onclick = () => mode(false);
  tabs[1].onclick = () => mode(true);
  remove.onclick = () => {
    file.value = "";
    stats();
    file.focus();
  };
  transcript.oninput = file.onchange = stats;
  $("#sample").onclick = () => {
    if (
      hasEdits() &&
      !confirm("Replace your unsaved title and notes with the sample?")
    )
      return;
    transcript.value = sampleText;
    title.value = "";
    mode(true);
  };
  const draft = state.draft;
  state.draft = null;
  if (sample === "sample") $("#sample").click();
  else if (draft?.file) {
    choose(draft.file);
  } else if (draft) {
    transcript.value = draft.text;
    mode(true);
    transcript.focus();
  }
  const primary = $(".primary", form);
  form.onkeydown = (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
      e.preventDefault();
      form.requestSubmit(primary);
    }
  };
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (form.inert) return;
    error.textContent = "";
    form.inert = true;
    try {
      const data = new FormData(form);
      const meeting = await (file.disabled
        ? api("meetings/upload", "POST", Object.fromEntries(data))
        : api("meetings/upload-file", "POST", data));
      if (state.unsavedUpload === unsaved) state.unsavedUpload = null;
      toast("Transcript saved");
      if (e.submitter === primary) {
        try {
          if (await start(meeting.id)) return;
        } catch (err) {
          toast(err.message);
        }
      }
      location.hash = link(meeting.id);
    } catch (err) {
      error.innerHTML = `Couldn’t save the transcript. <code>${esc(err.message)}</code> <button type="button">Retry</button>`;
      $("button", error).onclick = () =>
        form.requestSubmit(e.submitter || primary);
    } finally {
      form.inert = false;
    }
  };
}
