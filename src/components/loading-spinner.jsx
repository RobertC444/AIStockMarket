import { useState, useEffect, useRef } from 'react';

export default function LoadingSpinner({ onCancel }) {
  const [elapsed, setElapsed] = useState(0);
  const startRef = useRef(Date.now());

  useEffect(() => {
    const timer = setInterval(() => {
      setElapsed(Math.floor((Date.now() - startRef.current) / 1000));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const message =
    elapsed > 15
      ? 'Deep analysis in progress...'
      : elapsed > 5
        ? 'Opus is thinking deeply...'
        : 'Analyzing...';

  return (
    <div style={styles.container}>
      <div style={styles.dotsRow}>
        <span style={{ ...styles.dot, animationDelay: '0s' }} />
        <span style={{ ...styles.dot, animationDelay: '0.2s' }} />
        <span style={{ ...styles.dot, animationDelay: '0.4s' }} />
      </div>
      <div style={styles.message}>{message}</div>
      <div style={styles.timer}>{elapsed}s</div>
      {onCancel && (
        <button onClick={onCancel} style={styles.cancelBtn}>
          Cancel
        </button>
      )}
    </div>
  );
}

const styles = {
  container: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: 12,
    padding: 32,
  },
  dotsRow: {
    display: 'flex',
    gap: 8,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: '50%',
    backgroundColor: '#3b82f6',
    animation: 'pulse 1.2s ease-in-out infinite',
  },
  message: {
    fontSize: 14,
    color: '#a0a0a0',
  },
  timer: {
    fontSize: 13,
    color: '#666',
    fontFamily: 'monospace',
  },
  cancelBtn: {
    marginTop: 4,
    padding: '6px 16px',
    border: '1px solid #444',
    borderRadius: 6,
    backgroundColor: 'transparent',
    color: '#a0a0a0',
    fontSize: 13,
    cursor: 'pointer',
    transition: 'all 0.2s ease',
  },
};
