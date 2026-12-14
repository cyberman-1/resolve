/**
 * Dashboard page
 */

async function loadDashboard() {
    try {
        const [stats, meetings] = await Promise.all([
            getDashboardStats(),
            getMeetingHistory(),
        ]);
        renderStats(stats);
        renderRecentMeetings(meetings.slice(0, 5));
        renderPendingList(meetings.filter(m => !m.has_summary));
        renderOverdueList(meetings);
    } catch (err) {
        showToast('Error', err.message, 'danger');
    }
}

function renderStats(s) {
    const cards = [
        { label: 'Total Meetings', value: s.total_meetings, cls: '' },
        { label: 'AI Analyzed', value: s.analyzed_meetings, cls: 'success' },
        { label: 'Pending Analysis', value: s.pending_analysis, cls: 'warning' },
        { label: 'Action Items', value: s.total_actions, cls: 'accent' },
        { label: 'Completed', value: s.completed_actions, cls: 'success' },
        { label: 'Overdue', value: s.overdue_actions, cls: 'danger' },
    ];
    document.getElementById('stats-row').innerHTML = cards.map(c => `
        <div class="col-6 col-md-4 col-lg-2">
            <div class="stat-card ${c.cls}">
                <div class="stat-value">${c.value}</div>
                <div class="stat-label">${c.label}</div>
            </div>
        </div>`).join('');
}

function renderRecentMeetings(meetings) {
    const el = document.getElementById('recent-meetings');
    if (!meetings.length) {
        el.innerHTML = '<div class="empty-state"><i class="bi bi-inbox"></i>No meetings yet</div>';
        return;
    }
    el.innerHTML = meetings.map(m => `
        <div class="list-row" onclick="openMeetingDetail(${m.id})">
            <div>
                <div class="list-row-title">${escapeHtml(m.title)}</div>
                <div class="list-row-meta">${formatDate(m.meeting_date)} · ${m.word_count} words · ${m.action_count} actions</div>
            </div>
            <span class="${m.has_summary ? 'badge-analyzed' : 'badge-pending'}">${m.has_summary ? 'Analyzed' : 'Pending'}</span>
        </div>`).join('');
}

function renderPendingList(pending) {
    const el = document.getElementById('pending-list');
    if (!pending.length) {
        el.innerHTML = '<p class="text-muted small mb-0"><i class="bi bi-check-circle text-success"></i> All meetings analyzed!</p>';
        return;
    }
    el.innerHTML = pending.map(m => `
        <div class="list-row" onclick="selectedMeetingId=${m.id};navigateTo('analyze')">
            <div>
                <div class="list-row-title">${escapeHtml(m.title)}</div>
                <div class="list-row-meta">${formatDate(m.meeting_date)}</div>
            </div>
            <button class="btn btn-accent btn-sm" onclick="event.stopPropagation();selectedMeetingId=${m.id};navigateTo('analyze')">
                <i class="bi bi-robot"></i> Analyze
            </button>
        </div>`).join('');
}

async function renderOverdueList(meetings) {
    const el = document.getElementById('overdue-list');
    const today = new Date().toISOString().split('T')[0];
    let overdue = [];

    for (const m of meetings.filter(x => x.has_summary).slice(0, 5)) {
        try {
            const detail = await getMeetingDetail(m.id);
            detail.action_items.forEach(a => {
                if (a.due_date && a.due_date < today && a.status !== 'completed') {
                    overdue.push({ ...a, meetingTitle: m.title });
                }
            });
        } catch { /* skip */ }
    }

    if (!overdue.length) {
        el.innerHTML = '<p class="text-muted small mb-0"><i class="bi bi-check-circle text-success"></i> No overdue actions</p>';
        return;
    }
    el.innerHTML = overdue.slice(0, 5).map(a => `
        <div class="list-row">
            <div>
                <div class="list-row-title text-danger">${escapeHtml(a.title)}</div>
                <div class="list-row-meta">${escapeHtml(a.assignee) || 'Unassigned'} · Due ${formatDate(a.due_date)}</div>
            </div>
        </div>`).join('');
}
