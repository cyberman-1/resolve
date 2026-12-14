/**
 * MeetMind — core app: navigation, helpers, detail modal
 */

let currentPage = 'dashboard';
let selectedMeetingId = null;
let detailMeetingId = null;
let historyFilter = 'all';
let detailModal;

const PAGE_META = {
    dashboard: { title: 'Dashboard', subtitle: 'Overview of your meeting intelligence' },
    upload:    { title: 'Upload Transcript', subtitle: 'Paste text or upload a .txt file — no audio' },
    analyze:   { title: 'AI Analyze', subtitle: '3-agent pipeline: Reader → Analyst → Tracker' },
    history:   { title: 'Meeting History', subtitle: 'Browse, search, and export past meetings' },
};

document.addEventListener('DOMContentLoaded', () => {
    detailModal = new bootstrap.Modal(document.getElementById('detailModal'));
    setupNav();
    setDefaultDates();
    setupWordCounter();
    setupDragDrop();
    checkAI();
    navigateTo('dashboard');
});

function setupNav() {
    document.querySelectorAll('[data-page]').forEach(el => {
        el.addEventListener('click', e => {
            e.preventDefault();
            navigateTo(el.dataset.page);
        });
    });
}

function navigateTo(page) {
    currentPage = page;
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
    document.querySelector(`.nav-item[data-page="${page}"]`)?.classList.add('active');
    document.querySelectorAll('.page').forEach(p => p.classList.add('d-none'));
    document.getElementById(`page-${page}`)?.classList.remove('d-none');

    const meta = PAGE_META[page] || {};
    document.getElementById('page-title').textContent = meta.title || '';
    document.getElementById('page-subtitle').textContent = meta.subtitle || '';

    if (page === 'dashboard') loadDashboard();
    if (page === 'analyze') loadAnalyzePage();
    if (page === 'history') loadHistory();
}

async function checkAI() {
    const pill = document.getElementById('ai-status-pill');
    const label = document.getElementById('ai-status-label');
    try {
        const s = await getAIStatus();
        if (s.status === 'online' && s.model_available) {
            pill.className = 'ai-pill ai-pill-online';
            label.textContent = `${s.model} ready`;
        } else if (s.status === 'online') {
            pill.className = 'ai-pill ai-pill-warning';
            label.textContent = `Model ${s.model} missing`;
        } else {
            pill.className = 'ai-pill ai-pill-offline';
            label.textContent = 'Ollama offline';
        }
    } catch {
        pill.className = 'ai-pill ai-pill-offline';
        label.textContent = 'API offline';
    }
}

function showToast(title, message, type = 'info') {
    document.getElementById('toast-title').textContent = title;
    document.getElementById('toast-body').textContent = message;
    document.getElementById('toast').className = `toast border-${type}`;
    new bootstrap.Toast(document.getElementById('toast')).show();
}

function setDefaultDates() {
    const today = new Date().toISOString().split('T')[0];
    ['paste-date', 'file-date'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = today;
    });
}

function setupWordCounter() {
    const ta = document.getElementById('paste-transcript');
    const wordEl = document.getElementById('word-count');
    const charEl = document.getElementById('char-count');
    if (!ta) return;
    ta.addEventListener('input', () => {
        const text = ta.value;
        const words = text.trim() ? text.trim().split(/\s+/).length : 0;
        if (wordEl) wordEl.textContent = `${words} word${words !== 1 ? 's' : ''}`;
        if (charEl) charEl.textContent = `${text.length} char${text.length !== 1 ? 's' : ''}`;
    });
}

function setupDragDrop() {
    const zone = document.getElementById('drop-zone');
    const input = document.getElementById('file-input');
    if (!zone || !input) return;

    ['dragover', 'dragenter'].forEach(ev => zone.addEventListener(ev, e => {
        e.preventDefault();
        zone.classList.add('drag-over');
    }));
    ['dragleave', 'drop'].forEach(ev => zone.addEventListener(ev, e => {
        e.preventDefault();
        zone.classList.remove('drag-over');
    }));
    zone.addEventListener('drop', e => {
        const file = e.dataTransfer.files[0];
        if (file && file.name.endsWith('.txt')) {
            const dt = new DataTransfer();
            dt.items.add(file);
            input.files = dt.files;
            showSelectedFile(file);
        } else {
            showToast('Invalid file', 'Only .txt files are accepted.', 'warning');
        }
    });
}

function formatDate(d) {
    if (!d) return '—';
    return new Date(d).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

function escapeHtml(t) {
    const d = document.createElement('div');
    d.textContent = t || '';
    return d.innerHTML;
}

function isOverdue(dueDate, status) {
    if (!dueDate || status === 'completed') return false;
    return dueDate < new Date().toISOString().split('T')[0];
}

// ---- Render helpers ----

function renderAgentPipeline(steps, running = false) {
    const agents = [
        { name: 'Reader Agent', role: 'Identify participants & context', icon: 'bi-people' },
        { name: 'Analyst Agent', role: 'Extract summary & decisions', icon: 'bi-lightbulb' },
        { name: 'Tracker Agent', role: 'Find action items & deadlines', icon: 'bi-list-check' },
    ];
    return `<div class="agent-pipeline">${agents.map((a, i) => {
        const step = steps?.find(s => s.agent === a.name) || {};
        const state = running && i === 0 ? 'running' : step.status === 'done' ? 'done' : '';
        return `<div class="agent-step ${state}" id="agent-step-${i}">
            <div class="agent-icon"><i class="bi ${a.icon}"></i></div>
            <div>
                <div class="agent-name">${a.name}</div>
                <div class="agent-role">${a.role}</div>
                ${step.output ? `<div class="agent-output">${escapeHtml(step.output)}</div>` : ''}
            </div>
        </div>`;
    }).join('')}</div>`;
}

function renderAnalysisResults(summary, actions, participants) {
    const decisions = summary?.key_decisions || [];
    let html = '';

    if (participants) {
        html += `<div class="result-block">
            <div class="result-block-title"><i class="bi bi-people"></i> Participants</div>
            <p class="mb-0">${escapeHtml(participants)}</p>
        </div>`;
    }

    if (summary) {
        html += `<div class="result-block">
            <div class="result-block-title"><i class="bi bi-card-text"></i> Meeting Summary</div>
            <div class="summary-text">${escapeHtml(summary.summary_text)}</div>
        </div>
        <div class="result-block">
            <div class="result-block-title"><i class="bi bi-check2-square"></i> Key Decisions (${decisions.length})</div>
            ${decisions.length ? decisions.map((d, i) => `
                <div class="decision-item">
                    <div class="decision-num">${i + 1}</div>
                    <div>${escapeHtml(d)}</div>
                </div>`).join('') : '<p class="text-muted small">No decisions identified.</p>'}
        </div>`;
    }

    html += `<div class="result-block">
        <div class="result-block-title"><i class="bi bi-list-task"></i> Action Items (${actions.length})</div>
        ${actions.length ? actions.map(a => renderActionCard(a)).join('') : '<p class="text-muted small">No action items found.</p>'}
    </div>`;

    return html;
}

function renderActionCard(a) {
    const overdue = isOverdue(a.due_date, a.status);
    const done = a.status === 'completed';
    return `<div class="action-item-card ${done ? 'completed' : ''} ${overdue ? 'overdue' : ''}" id="action-${a.id}">
        <div class="action-check ${done ? 'checked' : ''}" onclick="toggleAction(${a.id})" title="Toggle complete">
            ${done ? '<i class="bi bi-check" style="font-size:.7rem"></i>' : ''}
        </div>
        <div class="flex-fill">
            <div class="${done ? 'text-decoration-line-through text-muted' : 'fw-semibold'}">${escapeHtml(a.title)}</div>
            <div class="small text-muted mt-1">
                <i class="bi bi-person"></i> ${escapeHtml(a.assignee) || 'Unassigned'}
                &nbsp;·&nbsp;
                <i class="bi bi-calendar3"></i> ${a.due_date ? formatDate(a.due_date) : 'No deadline'}
                ${overdue ? '<span class="text-danger fw-semibold"> · Overdue</span>' : ''}
            </div>
        </div>
    </div>`;
}

async function toggleAction(id) {
    try {
        await toggleActionStatus(id);
        if (detailMeetingId) openMeetingDetail(detailMeetingId);
        if (currentPage === 'dashboard') loadDashboard();
    } catch (err) {
        showToast('Error', err.message, 'danger');
    }
}

async function openMeetingDetail(id) {
    detailMeetingId = id;
    try {
        const m = await getMeetingDetail(id);
        document.getElementById('detail-title').textContent = m.title;
        document.getElementById('detail-meta').textContent =
            `${formatDate(m.meeting_date)} · ${m.word_count} words` +
            (m.participants ? ` · ${m.participants}` : '');
        document.getElementById('btn-download').disabled = !m.summary;

        const hasAnalysis = !!m.summary;
        document.getElementById('detail-tab-content').innerHTML = `
            <div class="tab-pane fade show active" id="tab-analysis">
                ${hasAnalysis
                    ? renderAnalysisResults(m.summary, m.action_items, m.participants)
                    : '<div class="alert alert-warning"><i class="bi bi-robot"></i> Not analyzed yet. Go to <strong>AI Analyze</strong> to run the agent pipeline.</div>'}
            </div>
            <div class="tab-pane fade" id="tab-actions">
                ${m.action_items.length
                    ? m.action_items.map(a => renderActionCard(a)).join('')
                    : '<p class="text-muted">No action items.</p>'}
            </div>
            <div class="tab-pane fade" id="tab-transcript">
                <div class="transcript-block">${escapeHtml(m.transcript)}</div>
            </div>`;

        detailModal.show();
    } catch (err) {
        showToast('Error', err.message, 'danger');
    }
}

function downloadSummary() {
    if (detailMeetingId) window.location.href = getDownloadUrl(detailMeetingId);
}

async function deleteCurrentMeeting() {
    if (!detailMeetingId || !confirm('Delete this meeting permanently?')) return;
    try {
        await deleteMeeting(detailMeetingId);
        detailModal.hide();
        showToast('Deleted', 'Meeting removed.', 'success');
        if (currentPage === 'history') loadHistory();
        if (currentPage === 'analyze') loadAnalyzePage();
        if (currentPage === 'dashboard') loadDashboard();
    } catch (err) {
        showToast('Error', err.message, 'danger');
    }
}
