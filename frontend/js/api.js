/**
 * API helper
 */
const API = '/api';

async function api(endpoint, options = {}) {
    const config = { ...options, headers: { ...options.headers } };
    if (!(options.body instanceof FormData)) {
        config.headers['Content-Type'] = 'application/json';
    }
    const res = await fetch(`${API}${endpoint}`, config);
    const data = await res.json().catch(() => null);
    if (!res.ok) {
        const msg = typeof data?.detail === 'string' ? data.detail : `Error ${res.status}`;
        throw new Error(msg);
    }
    return data;
}

// Dashboard
const getDashboardStats = () => api('/dashboard/stats');

// Meetings
const uploadTranscript = (title, transcript, meetingDate) =>
    api('/meetings/upload', { method: 'POST', body: JSON.stringify({ title, transcript, meeting_date: meetingDate || null }) });

const uploadTranscriptFile = (formData) =>
    api('/meetings/upload-file', { method: 'POST', body: formData });

const getMeetingHistory = (search, status) => {
    const params = new URLSearchParams();
    if (search) params.append('search', search);
    if (status && status !== 'all') params.append('status', status);
    const q = params.toString() ? `?${params}` : '';
    return api(`/meetings/history${q}`);
};

const getMeetingDetail = (id) => api(`/meetings/${id}`);
const deleteMeeting = (id) => api(`/meetings/${id}`, { method: 'DELETE' });
const getDownloadUrl = (id) => `${API}/meetings/${id}/download`;
const toggleActionStatus = (id) => api(`/meetings/actions/${id}/status`, { method: 'PATCH' });

// AI
const getAIStatus = () => api('/ai/status');
const generateSummary = (id) => api(`/ai/generate/${id}`, { method: 'POST' });
