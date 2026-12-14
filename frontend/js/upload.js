/**
 * Upload page — tabs, file drop, counters
 */

const SAMPLE_TRANSCRIPT = `Alice: Good morning team. Let's review our sprint progress.
Bob: I completed the API endpoints. All tests are passing.
Charlie: I found a session timeout bug in the login module.
Alice: Charlie, please fix that bug by Friday.
Bob: I'll send the API documentation to the team by Wednesday.
Alice: We decided to use SQLite for our student project database.
Charlie: I'll prepare test cases by next Monday.
Alice: Bob, please submit the project report by March 15th.
Bob: Confirmed. I'll handle the report submission.
Alice: Great work everyone. Meeting adjourned.`;

document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('paste-form').addEventListener('submit', handlePasteUpload);
    document.getElementById('file-form').addEventListener('submit', handleFileUpload);
    setupUploadTabs();
    setupFileInput();
});

function setupUploadTabs() {
    document.querySelectorAll('.upload-tab').forEach(tab => {
        tab.addEventListener('click', () => {
            const target = tab.dataset.uploadTab;
            document.querySelectorAll('.upload-tab').forEach(t => t.classList.remove('active'));
            document.querySelectorAll('.upload-panel').forEach(p => p.classList.remove('active'));
            tab.classList.add('active');
            document.getElementById(`upload-panel-${target}`).classList.add('active');
        });
    });
}

function setupFileInput() {
    const input = document.getElementById('file-input');
    if (!input) return;
    input.addEventListener('change', () => {
        if (input.files[0]) showSelectedFile(input.files[0]);
    });
}

function showSelectedFile(file) {
    document.getElementById('drop-content').classList.add('d-none');
    const selected = document.getElementById('drop-selected');
    selected.classList.remove('d-none');
    document.getElementById('drop-file-name').textContent = file.name;
    document.getElementById('drop-file-size').textContent = formatFileSize(file.size);
}

function clearFileSelection() {
    const input = document.getElementById('file-input');
    input.value = '';
    document.getElementById('drop-content').classList.remove('d-none');
    document.getElementById('drop-selected').classList.add('d-none');
}

function formatFileSize(bytes) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function loadSampleTranscript() {
    document.getElementById('paste-title').value = 'Weekly Team Standup';
    document.getElementById('paste-transcript').value = SAMPLE_TRANSCRIPT;
    document.getElementById('paste-transcript').dispatchEvent(new Event('input'));
    // Switch to paste tab if on file tab
    document.querySelector('.upload-tab[data-upload-tab="paste"]')?.click();
}

async function handlePasteUpload(e) {
    e.preventDefault();
    const title = document.getElementById('paste-title').value.trim();
    const transcript = document.getElementById('paste-transcript').value.trim();
    const date = document.getElementById('paste-date').value;
    if (!title || transcript.length < 10) {
        showToast('Validation', 'Title and transcript (min 10 chars) required.', 'warning');
        return;
    }
    await doUpload(() => uploadTranscript(title, transcript, date), e.target);
}

async function handleFileUpload(e) {
    e.preventDefault();
    const title = document.getElementById('file-title').value.trim();
    const date = document.getElementById('file-date').value;
    const file = document.getElementById('file-input').files[0];
    if (!title || !file) {
        showToast('Validation', 'Title and .txt file required.', 'warning');
        return;
    }
    const fd = new FormData();
    fd.append('title', title);
    fd.append('meeting_date', date);
    fd.append('file', file);
    await doUpload(() => uploadTranscriptFile(fd), e.target);
}

async function doUpload(uploadFn, form) {
    const btn = form.querySelector('button[type=submit]');
    const orig = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = '<span class="ai-spinner"></span> Uploading...';
    try {
        const meeting = await uploadFn();
        showToast('Uploaded', `"${meeting.title}" saved successfully.`, 'success');
        form.reset();
        setDefaultDates();
        clearFileSelection();
        return meeting;
    } catch (err) {
        showToast('Upload Failed', err.message, 'danger');
        return null;
    } finally {
        btn.disabled = false;
        btn.innerHTML = orig;
    }
}

async function uploadAndAnalyze(source) {
    let meeting;
    if (source === 'paste') {
        const title = document.getElementById('paste-title').value.trim();
        const transcript = document.getElementById('paste-transcript').value.trim();
        const date = document.getElementById('paste-date').value;
        if (!title || transcript.length < 10) {
            showToast('Validation', 'Fill in title and transcript first.', 'warning');
            return;
        }
        try {
            meeting = await uploadTranscript(title, transcript, date);
        } catch (err) {
            showToast('Upload Failed', err.message, 'danger');
            return;
        }
    } else {
        const title = document.getElementById('file-title').value.trim();
        const date = document.getElementById('file-date').value;
        const file = document.getElementById('file-input').files[0];
        if (!title || !file) {
            showToast('Validation', 'Fill in title and select a file first.', 'warning');
            return;
        }
        const fd = new FormData();
        fd.append('title', title);
        fd.append('meeting_date', date);
        fd.append('file', file);
        try {
            meeting = await uploadTranscriptFile(fd);
        } catch (err) {
            showToast('Upload Failed', err.message, 'danger');
            return;
        }
    }

    showToast('Uploaded', 'Running AI agents...', 'info');
    selectedMeetingId = meeting.id;
    navigateTo('analyze');
    setTimeout(() => runAnalysis(), 300);
}
