import { useEffect, useRef } from 'react';

const WIDGET_COLORS = {
  portfolio: '#3b82f6',
  news: '#10b981',
  macro: '#f59e0b',
  watchlist: '#8b5cf6',
};

function timeAgo(dateStr) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

export default function AnalysisHistory({ history, onSelect, onDelete, onClear, onClose, isMobile }) {
  const panelRef = useRef(null);

  useEffect(() => {
    function handleKey(e) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const containerStyle = {
    ...styles.container,
    ...(isMobile ? styles.containerMobile : {}),
    animation: 'slideInLeft 0.25s ease-out',
  };

  return (
    <>
      {isMobile && <div style={styles.backdrop} onClick={onClose} />}
      <div ref={panelRef} style={containerStyle}>
        <div style={styles.header}>
          <h2 style={styles.title}>History</h2>
          <div style={styles.headerActions}>
            {history.length > 0 && (
              <button onClick={onClear} style={styles.clearBtn}>
                Clear all
              </button>
            )}
            {isMobile && (
              <button onClick={onClose} style={styles.closeBtn}>
                ×
              </button>
            )}
          </div>
        </div>

        {history.length === 0 ? (
          <div style={styles.empty}>No analyses yet. Run your first query to see history here.</div>
        ) : (
          <div style={styles.list}>
            {history.map((item) => (
              <div
                key={item.id}
                style={styles.card}
                onClick={() => onSelect(item)}
                role="button"
                tabIndex={0}
              >
                <div style={styles.cardTop}>
                  <span
                    style={{
                      ...styles.widgetBadge,
                      backgroundColor: (WIDGET_COLORS[item.widget] || '#666') + '22',
                      color: WIDGET_COLORS[item.widget] || '#666',
                    }}
                  >
                    {item.widget}
                  </span>
                  <span style={styles.time}>{timeAgo(item.created_at)}</span>
                </div>
                <div style={styles.queryPreview}>
                  {item.query.length > 60 ? item.query.slice(0, 60) + '...' : item.query}
                </div>
                {item.input_tokens > 0 && (
                  <div style={styles.tokens}>
                    {item.input_tokens + item.output_tokens} tokens
                  </div>
                )}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onDelete(item.id);
                  }}
                  style={styles.deleteBtn}
                  title="Delete"
                >
                  ×
                </button>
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
    left: 0,
    bottom: 0,
    width: 280,
    backgroundColor: '#0f0f0f',
    borderRight: '1px solid #2a2a2a',
    padding: 16,
    overflowY: 'auto',
    zIndex: 999,
  },
  containerMobile: {
    width: '85%',
    maxWidth: 320,
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 16,
    fontWeight: 600,
    color: '#ffffff',
    margin: 0,
  },
  headerActions: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
  },
  clearBtn: {
    background: 'none',
    border: 'none',
    color: '#ef4444',
    fontSize: 12,
    cursor: 'pointer',
    padding: '4px 8px',
  },
  closeBtn: {
    background: 'none',
    border: 'none',
    color: '#a0a0a0',
    fontSize: 20,
    cursor: 'pointer',
    padding: '0 4px',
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
    gap: 8,
  },
  card: {
    position: 'relative',
    backgroundColor: '#1a1a1a',
    border: '1px solid #2a2a2a',
    borderRadius: 8,
    padding: 12,
    cursor: 'pointer',
    transition: 'all 0.15s ease',
  },
  cardTop: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  widgetBadge: {
    fontSize: 11,
    fontWeight: 600,
    padding: '2px 8px',
    borderRadius: 4,
    textTransform: 'uppercase',
  },
  time: {
    fontSize: 11,
    color: '#666',
  },
  queryPreview: {
    fontSize: 13,
    color: '#c0c0c0',
    lineHeight: 1.4,
  },
  tokens: {
    fontSize: 11,
    color: '#666',
    marginTop: 4,
    fontFamily: 'monospace',
  },
  deleteBtn: {
    position: 'absolute',
    top: 8,
    right: 8,
    background: 'none',
    border: 'none',
    color: '#666',
    fontSize: 16,
    cursor: 'pointer',
    padding: '0 4px',
    opacity: 0.5,
    transition: 'opacity 0.15s',
  },
};
