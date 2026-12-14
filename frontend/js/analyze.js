/**
 * AI Analyze page — 3-agent pipeline
 */

async function loadAnalyzePage() {
    const list = document.getElementById('analyze-meeting-list');
    try {
        const meetings = await getMeetingHistory();
        if (!meetings.length) {
            list.innerHTML = '<div class="empty-state"><i class="bi bi-inbox"></i>No meetings yet.<br><small>Upload a transcript first.</small></div>';
            document.getElementById('btn-analyze').disabled = true;
            return;
        }
        list.innerHTML = meetings.map(m => `
            <div class="picker-item ${selectedMeetingId === m.id ? 'active' : ''}"
                onclick="selectMeeting(${m.id})">
                <div class="d-flex justify-content-between align-items-start">
                    <div class="picker-title">${escapeHtml(m.title)}</div>
                    <span class="${m.has_summary ? 'badge-analyzed' : 'badge-pending'}">${m.has_summary ? 'Done' : 'Pending'}</span>
                </div>
                <div class="picker-meta">${formatDate(m.meeting_date)} · ${m.word_count} words · ${m.action_count} actions</div>
            </div>`).join('');

        if (selectedMeetingId) {
            const found = meetings.find(m => m.id === selectedMeetingId);
            if (found) await selectMeeting(found.id);
        }
    } catch (err) {
        list.innerHTML = `<p class="text-danger p-3">${err.message}</p>`;
    }
}

async function selectMeeting(id) {
    selectedMeetingId = id;
    document.querySelectorAll('.picker-item').forEach(el => el.classList.remove('active'));
    document.querySelectorAll('.picker-item').forEach(el => {
        if (el.getAttribute('onclick')?.includes(`(${id})`)) el.classList.add('active');
    });

    const panel = document.getElementById('analyze-panel-body');
    document.getElementById('btn-analyze').disabled = false;
    panel.innerHTML = '<p class="text-muted">Loading...</p>';

    try {
        const m = await getMeetingDetail(id);
        document.getElementById('analyze-panel-title').textContent = m.title;

        if (m.summary) {
            panel.innerHTML = `
                <div class="alert alert-success py-2 mb-3">
                    <i class="bi bi-check-circle"></i> Already analyzed.
                    Click <strong>Run Agents</strong> to regenerate.
                </div>
                ${renderAgentPipeline(m.summary ? [{agent:'Reader Agent',status:'done',output:m.participants},{agent:'Analyst Agent',status:'done',output:'Summary generated'},{agent:'Tracker Agent',status:'done',output:`${m.action_items.length} actions`}] : [])}
                <hr>
                ${renderAnalysisResults(m.summary, m.action_items, m.participants)}
                <button class="btn btn-success btn-sm mt-2" onclick="window.location.href='${getDownloadUrl(id)}'">
                    <i class="bi bi-download"></i> Download Report
                </button>`;
        } else {
            panel.innerHTML = `
                <div class="transcript-block mb-3" style="max-height:120px">${escapeHtml(m.transcript.substring(0, 400))}${m.transcript.length > 400 ? '...' : ''}</div>
                <p class="text-muted small mb-3">${m.word_count} words · Ready for analysis</p>
                ${renderAgentPipeline([])}
                <p class="text-muted small mt-3"><i class="bi bi-info-circle"></i> Click <strong>Run Agents</strong> to start the 3-agent pipeline.</p>`;
        }
    } catch (err) {
        panel.innerHTML = `<p class="text-danger">${err.message}</p>`;
    }
}

async function runAnalysis() {
    if (!selectedMeetingId) return;

    const btn = document.getElementById('btn-analyze');
    const panel = document.getElementById('analyze-panel-body');
    const orig = btn.innerHTML;

    btn.disabled = true;
    btn.innerHTML = '<span class="ai-spinner"></span> Running...';

    // Show animated pipeline
    panel.innerHTML = renderAgentPipeline([], true);
    const steps = document.querySelectorAll('.agent-step');
    for (let i = 0; i < steps.length; i++) {
        steps.forEach((s, j) => s.classList.toggle('running', j === i));
        await new Promise(r => setTimeout(r, 800));
    }

    try {
        const result = await generateSummary(selectedMeetingId);
        steps.forEach(s => { s.classList.remove('running'); s.classList.add('done'); });

        panel.innerHTML = `
            <div class="alert alert-success py-2 mb-3">
                <i class="bi bi-check-circle"></i> ${result.message}
            </div>
            ${renderAgentPipeline(result.agent_steps)}
            <hr>
            ${renderAnalysisResults(result.summary, result.action_items, result.participants)}
            <button class="btn btn-success btn-sm mt-2" onclick="window.location.href='${getDownloadUrl(selectedMeetingId)}'">
                <i class="bi bi-download"></i> Download Report
            </button>`;

        showToast('Analysis Complete', result.message, 'success');
        loadAnalyzePage();
    } catch (err) {
        panel.innerHTML = `<div class="alert alert-danger"><i class="bi bi-x-circle"></i> ${escapeHtml(err.message)}</div>`;
        showToast('Analysis Failed', err.message, 'danger');
    } finally {
        btn.disabled = false;
        btn.innerHTML = orig;
    }
}
