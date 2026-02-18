import { useState } from 'react';
import { analyzeStock } from '../api/claude.js';

const WIDGETS = [
  { id: 'portfolio', label: 'Portfolio', placeholder: 'Analyze my holdings: AAPL 40%, MSFT 30%, GOOGL 30%...' },
  { id: 'news', label: 'News', placeholder: 'What does the latest Fed decision mean for tech stocks?' },
  { id: 'macro', label: 'Macro', placeholder: 'How will rising yields affect growth stocks?' },
  { id: 'watchlist', label: 'Watchlist', placeholder: 'Compare NVDA vs AMD for a 12-month hold...' },
];

export default function StockAnalyst() {
  const [activeWidget, setActiveWidget] = useState('portfolio');
  const [input, setInput] = useState('');
  const [result, setResult] = useState(null);
  const [thinking, setThinking] = useState(null);
  const [showThinking, setShowThinking] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const widget = WIDGETS.find((w) => w.id === activeWidget);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!input.trim() || loading) return;

    setLoading(true);
    setError(null);
    setResult(null);
    setThinking(null);
    setShowThinking(false);

    try {
      const data = await analyzeStock({
        message: input.trim(),
        widget: activeWidget,
      });

      setResult(data.text);
      if (data.thinking) setThinking(data.thinking);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={styles.container}>
      <header style={styles.header}>
        <h1 style={styles.title}>AI Stock Analyst</h1>
        <span style={styles.badge}>claude-opus-4-6</span>
      </header>

      <nav style={styles.nav}>
        {WIDGETS.map((w) => (
          <button
            key={w.id}
            onClick={() => setActiveWidget(w.id)}
            style={{
              ...styles.tab,
              ...(activeWidget === w.id ? styles.tabActive : {}),
            }}
          >
            {w.label}
          </button>
        ))}
      </nav>

      <form onSubmit={handleSubmit} style={styles.form}>
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={widget.placeholder}
          rows={3}
          style={styles.textarea}
        />
        <button type="submit" disabled={loading || !input.trim()} style={styles.submitBtn}>
          {loading ? 'Analyzing...' : 'Run'}
        </button>
      </form>

      {error && <div style={styles.error}>{error}</div>}

      {thinking && (
        <div style={styles.thinkingSection}>
          <button
            onClick={() => setShowThinking(!showThinking)}
            style={styles.thinkingToggle}
          >
            {showThinking ? 'Hide reasoning' : 'Show reasoning'}
          </button>
          {showThinking && <pre style={styles.thinkingContent}>{thinking}</pre>}
        </div>
      )}

      {result && (
        <div style={styles.result}>
          <h2 style={styles.resultTitle}>{widget.label} Analysis</h2>
          <div style={styles.resultText}>{result}</div>
        </div>
      )}
    </div>
  );
}

const styles = {
  container: {
    maxWidth: 800,
    margin: '0 auto',
    padding: 24,
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
    color: '#e0e0e0',
    backgroundColor: '#121212',
    minHeight: '100vh',
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    marginBottom: 24,
  },
  title: {
    fontSize: 24,
    fontWeight: 600,
    margin: 0,
    color: '#ffffff',
  },
  badge: {
    fontSize: 12,
    padding: '2px 8px',
    borderRadius: 4,
    backgroundColor: '#1a3a2a',
    color: '#4ade80',
    fontFamily: 'monospace',
  },
  nav: {
    display: 'flex',
    gap: 4,
    marginBottom: 20,
    borderBottom: '1px solid #333',
    paddingBottom: 8,
  },
  tab: {
    padding: '8px 16px',
    border: 'none',
    borderRadius: 6,
    cursor: 'pointer',
    fontSize: 14,
    backgroundColor: 'transparent',
    color: '#999',
    transition: 'all 0.15s',
  },
  tabActive: {
    backgroundColor: '#1e1e1e',
    color: '#ffffff',
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
    marginBottom: 20,
  },
  textarea: {
    padding: 12,
    border: '1px solid #333',
    borderRadius: 8,
    fontSize: 14,
    resize: 'vertical',
    backgroundColor: '#1e1e1e',
    color: '#e0e0e0',
    fontFamily: 'inherit',
    outline: 'none',
  },
  submitBtn: {
    alignSelf: 'flex-end',
    padding: '10px 24px',
    border: 'none',
    borderRadius: 6,
    backgroundColor: '#2563eb',
    color: '#ffffff',
    fontSize: 14,
    fontWeight: 500,
    cursor: 'pointer',
  },
  error: {
    padding: 12,
    borderRadius: 8,
    backgroundColor: '#2d1515',
    color: '#f87171',
    fontSize: 14,
    marginBottom: 16,
  },
  thinkingSection: {
    marginBottom: 16,
  },
  thinkingToggle: {
    padding: '6px 14px',
    border: '1px solid #333',
    borderRadius: 6,
    backgroundColor: '#1e1e1e',
    color: '#a0a0a0',
    fontSize: 13,
    cursor: 'pointer',
  },
  thinkingContent: {
    marginTop: 8,
    padding: 12,
    borderRadius: 8,
    backgroundColor: '#1a1a2e',
    color: '#a0a0d0',
    fontSize: 13,
    fontFamily: 'monospace',
    whiteSpace: 'pre-wrap',
    wordBreak: 'break-word',
    maxHeight: 300,
    overflow: 'auto',
  },
  result: {
    padding: 20,
    borderRadius: 8,
    backgroundColor: '#1e1e1e',
    border: '1px solid #333',
  },
  resultTitle: {
    fontSize: 16,
    fontWeight: 600,
    marginTop: 0,
    marginBottom: 12,
    color: '#ffffff',
  },
  resultText: {
    fontSize: 14,
    lineHeight: 1.7,
    whiteSpace: 'pre-wrap',
  },
};
