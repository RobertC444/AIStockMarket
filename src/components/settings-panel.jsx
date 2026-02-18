import { useEffect, useRef } from 'react';

const DETAIL_LEVELS = ['Concise', 'Standard', 'Detailed'];
const MAX_TOKEN_OPTIONS = [2000, 4000, 8000, 16000];

export default function SettingsPanel({ settings, onUpdate, onClose, isMobile }) {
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
    animation: 'slideInRight 0.25s ease-out',
  };

  return (
    <>
      <div style={styles.backdrop} onClick={onClose} />
      <div ref={panelRef} style={containerStyle}>
        <div style={styles.header}>
          <h2 style={styles.title}>Settings</h2>
          <button onClick={onClose} style={styles.closeBtn}>
            ×
          </button>
        </div>

        {/* Thinking Budget */}
        <div style={styles.section}>
          <label style={styles.label}>
            Thinking Budget: <span style={styles.value}>{settings.thinkingBudget.toLocaleString()} tokens</span>
          </label>
          <input
            type="range"
            min={1000}
            max={10000}
            step={500}
            value={settings.thinkingBudget}
            onChange={(e) => onUpdate({ ...settings, thinkingBudget: Number(e.target.value) })}
            style={styles.slider}
          />
          <div style={styles.rangeLabels}>
            <span>1,000</span>
            <span>10,000</span>
          </div>
        </div>

        {/* Max Output Tokens */}
        <div style={styles.section}>
          <label style={styles.label}>Max Output Tokens</label>
          <div style={styles.radioGroup}>
            {MAX_TOKEN_OPTIONS.map((val) => (
              <button
                key={val}
                onClick={() => onUpdate({ ...settings, maxTokens: val })}
                style={{
                  ...styles.radioBtn,
                  ...(settings.maxTokens === val ? styles.radioBtnActive : {}),
                }}
              >
                {val.toLocaleString()}
              </button>
            ))}
          </div>
        </div>

        {/* Detail Level */}
        <div style={styles.section}>
          <label style={styles.label}>Detail Level</label>
          <div style={styles.radioGroup}>
            {DETAIL_LEVELS.map((level) => (
              <button
                key={level}
                onClick={() => onUpdate({ ...settings, detailLevel: level.toLowerCase() })}
                style={{
                  ...styles.radioBtn,
                  ...(settings.detailLevel === level.toLowerCase() ? styles.radioBtnActive : {}),
                }}
              >
                {level}
              </button>
            ))}
          </div>
        </div>

        {/* Charts Toggle */}
        <div style={styles.section}>
          <div style={styles.toggleRow}>
            <label style={styles.label}>Show Charts</label>
            <button
              onClick={() => onUpdate({ ...settings, chartsEnabled: !settings.chartsEnabled })}
              style={{
                ...styles.toggle,
                backgroundColor: settings.chartsEnabled ? '#3b82f6' : '#333',
              }}
            >
              <div
                style={{
                  ...styles.toggleKnob,
                  transform: settings.chartsEnabled ? 'translateX(20px)' : 'translateX(0)',
                }}
              />
            </button>
          </div>
        </div>

        {/* Email for Alerts */}
        <div style={styles.section}>
          <label style={styles.label}>Alert Email</label>
          <input
            type="email"
            value={settings.email || ''}
            onChange={(e) => onUpdate({ ...settings, email: e.target.value })}
            placeholder="your@email.com"
            style={styles.input}
          />
        </div>

        {/* Custom Context */}
        <div style={styles.section}>
          <label style={styles.label}>Custom Context</label>
          <textarea
            value={settings.customContext || ''}
            onChange={(e) => onUpdate({ ...settings, customContext: e.target.value })}
            placeholder="e.g., I'm a conservative investor focused on dividends..."
            rows={3}
            style={styles.textarea}
          />
          <div style={styles.hint}>This context is included in every analysis request.</div>
        </div>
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
    width: 360,
    backgroundColor: '#121212',
    borderLeft: '1px solid #2a2a2a',
    padding: 24,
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
    marginBottom: 24,
  },
  title: {
    fontSize: 18,
    fontWeight: 600,
    color: '#ffffff',
    margin: 0,
  },
  closeBtn: {
    background: 'none',
    border: 'none',
    color: '#a0a0a0',
    fontSize: 24,
    cursor: 'pointer',
    padding: '0 4px',
  },
  section: {
    marginBottom: 24,
  },
  label: {
    display: 'block',
    fontSize: 13,
    fontWeight: 500,
    color: '#a0a0a0',
    marginBottom: 8,
  },
  value: {
    color: '#3b82f6',
    fontFamily: 'monospace',
  },
  slider: {
    width: '100%',
    accentColor: '#3b82f6',
    cursor: 'pointer',
  },
  rangeLabels: {
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: 11,
    color: '#666',
    marginTop: 4,
  },
  radioGroup: {
    display: 'flex',
    gap: 8,
    flexWrap: 'wrap',
  },
  radioBtn: {
    padding: '8px 14px',
    border: '1px solid #333',
    borderRadius: 6,
    backgroundColor: '#1a1a1a',
    color: '#a0a0a0',
    fontSize: 13,
    cursor: 'pointer',
    transition: 'all 0.2s ease',
    minHeight: 36,
  },
  radioBtnActive: {
    backgroundColor: '#1e3a5f',
    borderColor: '#3b82f6',
    color: '#ffffff',
  },
  toggleRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  toggle: {
    width: 44,
    height: 24,
    borderRadius: 12,
    border: 'none',
    cursor: 'pointer',
    position: 'relative',
    transition: 'background-color 0.2s ease',
    padding: 0,
  },
  toggleKnob: {
    width: 20,
    height: 20,
    borderRadius: '50%',
    backgroundColor: '#ffffff',
    position: 'absolute',
    top: 2,
    left: 2,
    transition: 'transform 0.2s ease',
  },
  input: {
    width: '100%',
    padding: '10px 12px',
    border: '1px solid #333',
    borderRadius: 8,
    backgroundColor: '#1a1a1a',
    color: '#e0e0e0',
    fontSize: 14,
    fontFamily: 'inherit',
    outline: 'none',
    boxSizing: 'border-box',
  },
  textarea: {
    width: '100%',
    padding: '10px 12px',
    border: '1px solid #333',
    borderRadius: 8,
    backgroundColor: '#1a1a1a',
    color: '#e0e0e0',
    fontSize: 14,
    fontFamily: 'inherit',
    outline: 'none',
    resize: 'vertical',
    boxSizing: 'border-box',
  },
  hint: {
    fontSize: 11,
    color: '#666',
    marginTop: 4,
  },
};
