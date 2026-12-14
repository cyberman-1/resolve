/**
 * History page — card grid with search and filters
 */

function setHistoryFilter(filter) {
    historyFilter = filter;
    document.querySelectorAll('.btn-filter').forEach(b => {
        b.classList.toggle('active', b.dataset.filter === filter);
    });
    loadHistory();
}

async function loadHistory() {
    const grid = document.getElementById('history-grid');
    const search = document.getElementById('history-search')?.value || '';

    try {
        const meetings = await getMeetingHistory(search, historyFilter);

        if (!meetings.length) {
            grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1">
                <i class="bi bi-search"></i>
                ${search ? 'No meetings match your search.' : 'No meetings yet. Upload a transcript to get started.'}
            </div>`;
            return;
        }

        grid.innerHTML = meetings.map(m => `
            <div class="history-card" onclick="openMeetingDetail(${m.id})">
                <div class="d-flex justify-content-between align-items-start mb-1">
                    <div class="history-card-title">${escapeHtml(m.title)}</div>
                    <span class="${m.has_summary ? 'badge-analyzed' : 'badge-pending'}">${m.has_summary ? 'Analyzed' : 'Pending'}</span>
                </div>
                <div class="history-card-meta">
                    <i class="bi bi-calendar3"></i> ${formatDate(m.meeting_date)}
                    &nbsp;·&nbsp;
                    <i class="bi bi-file-text"></i> ${m.word_count} words
                    ${m.participants ? `&nbsp;·&nbsp;<i class="bi bi-people"></i> ${escapeHtml(m.participants.split(',')[0])}${m.participants.includes(',') ? '...' : ''}` : ''}
                </div>
                <div class="history-card-footer">
                    <span class="small text-muted">
                        <i class="bi bi-list-check"></i> ${m.action_count} actions
                        ${m.pending_actions ? `· <span class="text-warning">${m.pending_actions} pending</span>` : ''}
                    </span>
                    <div class="d-flex gap-1" onclick="event.stopPropagation()">
                        ${m.has_summary ? `
                        <a href="${getDownloadUrl(m.id)}" class="btn btn-sm btn-outline-success" title="Download">
                            <i class="bi bi-download"></i>
                        </a>` : `
                        <button class="btn btn-sm btn-accent" title="Analyze"
                            onclick="selectedMeetingId=${m.id};navigateTo('analyze')">
                            <i class="bi bi-robot"></i>
                        </button>`}
                        <button class="btn btn-sm btn-outline-danger" title="Delete"
                            onclick="deleteFromHistory(${m.id})">
                            <i class="bi bi-trash"></i>
                        </button>
                    </div>
                </div>
            </div>`).join('');
    } catch (err) {
        grid.innerHTML = `<p class="text-danger">${err.message}</p>`;
    }
}

async function deleteFromHistory(id) {
    if (!confirm('Delete this meeting?')) return;
    try {
        await deleteMeeting(id);
        showToast('Deleted', 'Meeting removed.', 'success');
        loadHistory();
    } catch (err) {
        showToast('Error', err.message, 'danger');
    }
}
