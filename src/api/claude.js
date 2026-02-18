const API_BASE = '/api';

export async function analyzeStock({ message, widget = 'portfolio', context = null, settings = {} }) {
  const res = await fetch(`${API_BASE}/analyze`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message,
      widget,
      context,
      thinkingBudget: settings.thinkingBudget || 5000,
      maxTokens: settings.maxTokens || 8000,
      detailLevel: settings.detailLevel || 'standard',
      customContext: settings.customContext || null,
    }),
    signal: settings.signal,
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Request failed' }));
    throw new Error(err.error || `HTTP ${res.status}`);
  }

  return res.json();
}

// --- History ---

export async function getHistory() {
  const res = await fetch(`${API_BASE}/history`);
  if (!res.ok) throw new Error('Failed to load history');
  return res.json();
}

export async function deleteHistoryItem(id) {
  await fetch(`${API_BASE}/history/${id}`, { method: 'DELETE' });
}

export async function clearHistory() {
  await fetch(`${API_BASE}/history/all`, { method: 'DELETE' });
}

// --- Alerts ---

export async function getAlerts() {
  const res = await fetch(`${API_BASE}/alerts`);
  if (!res.ok) throw new Error('Failed to load alerts');
  return res.json();
}

export async function createAlertApi(data) {
  const res = await fetch(`${API_BASE}/alerts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error('Failed to create alert');
  return res.json();
}

export async function updateAlertApi(id, data) {
  const res = await fetch(`${API_BASE}/alerts/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error('Failed to update alert');
  return res.json();
}

export async function deleteAlertApi(id) {
  await fetch(`${API_BASE}/alerts/${id}`, { method: 'DELETE' });
}

export async function getAlertHistoryApi(id) {
  const res = await fetch(`${API_BASE}/alerts/${id}/history`);
  if (!res.ok) throw new Error('Failed to load alert history');
  return res.json();
}

export async function runAlertNow(id) {
  const res = await fetch(`${API_BASE}/alerts/${id}/run`, { method: 'POST' });
  if (!res.ok) throw new Error('Failed to run alert');
  return res.json();
}
