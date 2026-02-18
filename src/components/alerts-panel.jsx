import { useState, useEffect, useRef } from 'react';

const SCHEDULE_OPTIONS = [
  { value: 1, label: 'Every hour' },
  { value: 4, label: 'Every 4 hours' },
  { value: 12, label: 'Every 12 hours' },
  { value: 24, label: 'Every 24 hours' },
];

const WIDGET_OPTIONS = ['portfolio', 'news', 'macro', 'watchlist'];

const SEVERITY_COLORS = {
  info: '#3b82f6',
  warning: '#f59e0b',
  critical: '#ef4444',
};

function timeAgo(dateStr) {
  if (!dateStr) return 'Never';
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export default function AlertsPanel({ alerts, alertHistory, email, onCreateAlert, onUpdateAlert, onDeleteAlert, onRunAlert, onLoadHistory, onClose, isMobile }) {
  const [showForm, setShowForm] = useState(false);
  const [expandedId, setExpandedId] = useState(null);
  const [form, setForm] = useState({
    name: '',
    widget: 'portfolio',
    prompt: '',
    schedule_hours: 4,
    email: email || '',
  });

  const panelRef = useRef(null);

  useEffect(() => {
    function handleKey(e) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  function handleSubmit(e) {
    e.preventDefault();
    if (!form.name.trim() || !form.prompt.trim()) return;
    onCreateAlert(form);
    setForm({ name: '', widget: 'portfolio', prompt: '', schedule_hours: 4, email: email || '' });
    setShowForm(false);
  }

  function toggleExpand(id) {
    if (expandedId === id) {
      setExpandedId(null);
    } else {
      setExpandedId(id);
      onLoadHistory(id);
    }
  }

  const containerStyle = {
    ...styles.container,
    ...(isMobile ? styles.containerMobile : {}),
    animation: 'slideInRight 0.25s ease-out',
  };

  return (
    <>
      <div style={styles.backdrop} onClick={onClose} />
      <div ref={panelRef} style={containerStyle}>
        <div style={styles.header}>
          <h2 style={styles.title}>Alerts</h2>
          <div style={styles.headerActions}>
            <button onClick={() => setShowForm(!showForm)} style={styles.addBtn}>
              {showForm ? 'Cancel' : '+ New Alert'}
            </button>
            <button onClick={onClose} style={styles.closeBtn}>
              ×
            </button>
          </div>
        </div>

        {/* New Alert Form */}
        {showForm && (
          <form onSubmit={handleSubmit} style={styles.form}>
            <input
              type="text"
              placeholder="Alert name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              style={styles.input}
            />
            <select
              value={form.widget}
              onChange={(e) => setForm({ ...form, widget: e.target.value })}
              style={styles.select}
            >
              {WIDGET_OPTIONS.map((w) => (
                <option key={w} value={w}>
                  {w.charAt(0).toUpperCase() + w.slice(1)}
                </option>
              ))}
            </select>
            <textarea
              placeholder="Analysis prompt (e.g., 'Check NVDA for earnings surprises or rating changes')"
              value={form.prompt}
              onChange={(e) => setForm({ ...form, prompt: e.target.value })}
              rows={3}
              style={styles.textarea}
            />
            <select
              value={form.schedule_hours}
              onChange={(e) => setForm({ ...form, schedule_hours: Number(e.target.value) })}
              style={styles.select}
            >
              {SCHEDULE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <input
              type="email"
              placeholder="Email for notifications"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              style={styles.input}
            />
            <button type="submit" style={styles.submitBtn}>
              Create Alert
            </button>
          </form>
        )}

        {/* Alert List */}
        {alerts.length === 0 && !showForm ? (
          <div style={styles.empty}>
            No alerts configured. Create one to get notified when Opus detects significant market events.
          </div>
        ) : (
          <div style={styles.list}>
            {alerts.map((alert) => (
              <div key={alert.id} style={styles.alertCard}>
                <div style={styles.alertHeader} onClick={() => toggleExpand(alert.id)}>
                  <div style={styles.alertInfo}>
                    <div style={styles.alertName}>{alert.name}</div>
                    <div style={styles.alertMeta}>
                      <span style={{ ...styles.widgetBadge, color: SEVERITY_COLORS[alert.last_result] || '#666' }}>
                        {alert.widget}
                      </span>
                      <span style={styles.schedule}>
                        Every {alert.schedule_hours}h
                      </span>
                      <span style={styles.lastRun}>
                        {alert.last_run ? `Last: ${timeAgo(alert.last_run)}` : 'Never run'}
                      </span>
                    </div>
                  </div>
                  <div style={styles.alertActions}>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onRunAlert(alert.id);
                      }}
                      style={styles.runBtn}
                      title="Run now"
                    >
                      Run
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onUpdateAlert(alert.id, { enabled: alert.enabled ? 0 : 1 });
                      }}
                      style={{
                        ...styles.toggleBtn,
                        backgroundColor: alert.enabled ? '#10b981' : '#333',
                      }}
                    >
                      {alert.enabled ? 'ON' : 'OFF'}
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteAlert(alert.id);
                      }}
                      style={styles.deleteBtn}
                    >
                      ×
                    </button>
                  </div>
                </div>

                {/* Expanded: Alert History */}
                {expandedId === alert.id && (
                  <div style={styles.historySection}>
                    <div style={styles.promptPreview}>{alert.prompt}</div>
                    {(alertHistory[alert.id] || []).length === 0 ? (
                      <div style={styles.noHistory}>No runs yet</div>
                    ) : (
                      (alertHistory[alert.id] || []).map((run) => (
                        <div key={run.id} style={styles.historyItem}>
                          <span
                            style={{
                              ...styles.severityBadge,
                              backgroundColor: (SEVERITY_COLORS[run.severity] || '#666') + '22',
                              color: SEVERITY_COLORS[run.severity] || '#666',
                            }}
                          >
                            {run.severity}
                          </span>
                          <span style={styles.historyTime}>{timeAgo(run.created_at)}</span>
                          {run.emailed === 1 && <span style={styles.emailedBadge}>emailed</span>}
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}

const styles = {
  backdrop: {
    position: 'fixed',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.5)',
    zIndex: 998,
  },
  container: {
    position: 'fixed',
    top: 0,
    right: 0,
    bottom: 0,
    width: 400,
    backgroundColor: '#121212',
    borderLeft: '1px solid #2a2a2a',
    padding: 20,
    overflowY: 'auto',
    zIndex: 999,
  },
  containerMobile: {
    width: '100%',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  title: {
    fontSize: 18,
    fontWeight: 600,
    color: '#ffffff',
    margin: 0,
  },
  headerActions: {
    display: 'flex',
    gap: 8,
    alignItems: 'center',
  },
  addBtn: {
    padding: '6px 14px',
    border: '1px solid #3b82f6',
    borderRadius: 6,
    backgroundColor: 'transparent',
    color: '#3b82f6',
    fontSize: 13,
    cursor: 'pointer',
    transition: 'all 0.2s ease',
  },
  closeBtn: {
    background: 'none',
    border: 'none',
    color: '#a0a0a0',
    fontSize: 24,
    cursor: 'pointer',
    padding: '0 4px',
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: 10,
    marginBottom: 20,
    padding: 16,
    backgroundColor: '#1a1a1a',
    borderRadius: 10,
    border: '1px solid #2a2a2a',
  },
  input: {
    padding: '10px 12px',
    border: '1px solid #333',
    borderRadius: 8,
    backgroundColor: '#121212',
    color: '#e0e0e0',
    fontSize: 14,
    fontFamily: 'inherit',
    outline: 'none',
  },
  select: {
    padding: '10px 12px',
    border: '1px solid #333',
    borderRadius: 8,
    backgroundColor: '#121212',
    color: '#e0e0e0',
    fontSize: 14,
    fontFamily: 'inherit',
    outline: 'none',
  },
  textarea: {
    padding: '10px 12px',
    border: '1px solid #333',
    borderRadius: 8,
    backgroundColor: '#121212',
    color: '#e0e0e0',
    fontSize: 14,
    fontFamily: 'inherit',
    outline: 'none',
    resize: 'vertical',
  },
  submitBtn: {
    padding: '10px 20px',
    border: 'none',
    borderRadius: 8,
    backgroundColor: '#3b82f6',
    color: '#ffffff',
    fontSize: 14,
    fontWeight: 500,
    cursor: 'pointer',
    transition: 'all 0.2s ease',
  },
  empty: {
    color: '#666',
    fontSize: 13,
    textAlign: 'center',
    marginTop: 40,
    lineHeight: 1.5,
  },
  list: {
    display: 'flex',
    flexDirection: 'column',
    gap: 10,
  },
  alertCard: {
    backgroundColor: '#1a1a1a',
    border: '1px solid #2a2a2a',
    borderRadius: 10,
    overflow: 'hidden',
  },
  alertHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 14,
    cursor: 'pointer',
    transition: 'background-color 0.15s ease',
  },
  alertInfo: {
    flex: 1,
    minWidth: 0,
  },
  alertName: {
    fontSize: 14,
    fontWeight: 500,
    color: '#ffffff',
    marginBottom: 4,
  },
  alertMeta: {
    display: 'flex',
    gap: 10,
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  widgetBadge: {
    fontSize: 11,
    fontWeight: 600,
    textTransform: 'uppercase',
  },
  schedule: {
    fontSize: 11,
    color: '#666',
  },
  lastRun: {
    fontSize: 11,
    color: '#666',
  },
  alertActions: {
    display: 'flex',
    gap: 6,
    alignItems: 'center',
    marginLeft: 12,
  },
  runBtn: {
    padding: '4px 10px',
    border: '1px solid #333',
    borderRadius: 4,
    backgroundColor: 'transparent',
    color: '#a0a0a0',
    fontSize: 11,
    cursor: 'pointer',
    transition: 'all 0.2s ease',
  },
  toggleBtn: {
    padding: '4px 10px',
    border: 'none',
    borderRadius: 4,
    color: '#ffffff',
    fontSize: 11,
    fontWeight: 600,
    cursor: 'pointer',
    transition: 'all 0.2s ease',
  },
  deleteBtn: {
    background: 'none',
    border: 'none',
    color: '#666',
    fontSize: 18,
    cursor: 'pointer',
    padding: '0 4px',
  },
  historySection: {
    borderTop: '1px solid #2a2a2a',
    padding: 14,
  },
  promptPreview: {
    fontSize: 12,
    color: '#888',
    marginBottom: 10,
    fontStyle: 'italic',
    lineHeight: 1.4,
  },
  noHistory: {
    fontSize: 12,
    color: '#666',
    textAlign: 'center',
    padding: 8,
  },
  historyItem: {
    display: 'flex',
    gap: 8,
    alignItems: 'center',
    padding: '6px 0',
    borderBottom: '1px solid #1a1a1a',
  },
  severityBadge: {
    fontSize: 10,
    fontWeight: 600,
    padding: '2px 8px',
    borderRadius: 4,
    textTransform: 'uppercase',
  },
  historyTime: {
    fontSize: 11,
    color: '#666',
  },
  emailedBadge: {
    fontSize: 10,
    color: '#10b981',
  },
};
