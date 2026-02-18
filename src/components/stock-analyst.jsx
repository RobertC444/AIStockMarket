import { useState, useEffect, useRef, useCallback } from 'react';
import { analyzeStock, getHistory, deleteHistoryItem, clearHistory, getAlerts, createAlertApi, updateAlertApi, deleteAlertApi, getAlertHistoryApi, runAlertNow } from '../api/claude.js';
import { useBreakpoint } from '../hooks/use-media-query.js';
import { useLocalStorage } from '../hooks/use-local-storage.js';
import MarkdownRenderer from './markdown-renderer.jsx';
import ChartRenderer, { extractChartData } from './chart-renderer.jsx';
import LoadingSpinner from './loading-spinner.jsx';
import SettingsPanel from './settings-panel.jsx';
import AnalysisHistory from './analysis-history.jsx';
import AlertsPanel from './alerts-panel.jsx';

const WIDGETS = [
  { id: 'portfolio', label: 'Portfolio', icon: '\u{1F4CA}', placeholder: 'Analyze my holdings: AAPL 40%, MSFT 30%, GOOGL 30%...' },
  { id: 'news', label: 'News', icon: '\u{1F4F0}', placeholder: 'What does the latest Fed decision mean for tech stocks?' },
  { id: 'macro', label: 'Macro', icon: '\u{1F30D}', placeholder: 'How will rising yields affect growth stocks?' },
  { id: 'watchlist', label: 'Watchlist', icon: '\u{1F440}', placeholder: 'Compare NVDA vs AMD for a 12-month hold...' },
];

const DEFAULT_SETTINGS = {
  thinkingBudget: 5000,
  maxTokens: 8000,
  detailLevel: 'standard',
  customContext: '',
  chartsEnabled: true,
  email: '',
};

export default function StockAnalyst() {
  const { isMobile, isDesktop } = useBreakpoint();

  // Settings
  const [settings, setSettings] = useLocalStorage('ai-stock-settings', DEFAULT_SETTINGS);

  // UI state
  const [activeWidget, setActiveWidget] = useState('portfolio');
  const [input, setInput] = useState('');
  const [result, setResult] = useState(null);
  const [thinking, setThinking] = useState(null);
  const [metadata, setMetadata] = useState(null);
  const [charts, setCharts] = useState([]);
  const [showThinking, setShowThinking] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [copied, setCopied] = useState(false);

  // Panels
  const [showSettings, setShowSettings] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [showAlerts, setShowAlerts] = useState(false);

  // Data
  const [history, setHistory] = useState([]);
  const [alerts, setAlerts] = useState([]);
  const [alertHistory, setAlertHistory] = useState({});
  const [hasUnreadAlerts, setHasUnreadAlerts] = useState(false);

  const abortRef = useRef(null);
  const textareaRef = useRef(null);

  const widget = WIDGETS.find((w) => w.id === activeWidget);

  // Load history and alerts on mount
  useEffect(() => {
    getHistory().then(setHistory).catch(() => {});
    getAlerts().then((a) => {
      setAlerts(a);
      setHasUnreadAlerts(a.some((al) => al.last_result === 'warning' || al.last_result === 'critical'));
    }).catch(() => {});
  }, []);

  // Keyboard shortcut: Ctrl+Enter to submit
  useEffect(() => {
    function handleKeyDown(e) {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        handleSubmit();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  });

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = Math.min(textareaRef.current.scrollHeight, 200) + 'px';
    }
  }, [input]);

  const handleSubmit = useCallback(async (e) => {
    if (e) e.preventDefault();
    if (!input.trim() || loading) return;

    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError(null);
    setResult(null);
    setThinking(null);
    setMetadata(null);
    setCharts([]);
    setShowThinking(false);

    try {
      const data = await analyzeStock({
        message: input.trim(),
        widget: activeWidget,
        settings: { ...settings, signal: controller.signal },
      });

      // Extract charts from response
      if (settings.chartsEnabled) {
        const { charts: extractedCharts, cleanedText } = extractChartData(data.text, activeWidget);
        setResult(cleanedText);
        setCharts(extractedCharts);
      } else {
        setResult(data.text);
      }

      if (data.thinking) setThinking(data.thinking);
      setMetadata({
        model: data.model,
        response_time_ms: data.response_time_ms,
        input_tokens: data.input_tokens,
        output_tokens: data.output_tokens,
        thinking_tokens: data.thinking_tokens,
      });

      // Refresh history
      getHistory().then(setHistory).catch(() => {});
    } catch (err) {
      if (err.name !== 'AbortError') {
        setError(err.message);
      }
    } finally {
      setLoading(false);
      abortRef.current = null;
    }
  }, [input, loading, activeWidget, settings]);

  function handleCancel() {
    if (abortRef.current) {
      abortRef.current.abort();
      setLoading(false);
    }
  }

  function handleCopy() {
    if (result) {
      navigator.clipboard.writeText(result).then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      });
    }
  }

  function handleHistorySelect(item) {
    setResult(item.response);
    setThinking(item.thinking || null);
    setMetadata({
      model: item.model,
      response_time_ms: item.response_time_ms,
      input_tokens: item.input_tokens,
      output_tokens: item.output_tokens,
      thinking_tokens: item.thinking_tokens,
    });
    if (settings.chartsEnabled && item.response) {
      const { charts: c, cleanedText } = extractChartData(item.response, item.widget);
      setResult(cleanedText);
      setCharts(c);
    } else {
      setCharts([]);
    }
    setActiveWidget(item.widget);
    setShowHistory(false);
    setError(null);
  }

  async function handleDeleteHistory(id) {
    await deleteHistoryItem(id);
    setHistory((h) => h.filter((item) => item.id !== id));
  }

  async function handleClearHistory() {
    await clearHistory();
    setHistory([]);
  }

  // Alert handlers
  async function handleCreateAlert(data) {
    const alert = await createAlertApi(data);
    setAlerts((a) => [alert, ...a]);
  }

  async function handleUpdateAlert(id, fields) {
    const updated = await updateAlertApi(id, fields);
    setAlerts((a) => a.map((al) => (al.id === id ? updated : al)));
  }

  async function handleDeleteAlert(id) {
    await deleteAlertApi(id);
    setAlerts((a) => a.filter((al) => al.id !== id));
  }

  async function handleRunAlert(id) {
    await runAlertNow(id);
    const updatedAlerts = await getAlerts();
    setAlerts(updatedAlerts);
    const hist = await getAlertHistoryApi(id);
    setAlertHistory((h) => ({ ...h, [id]: hist }));
  }

  async function handleLoadAlertHistory(id) {
    const hist = await getAlertHistoryApi(id);
    setAlertHistory((h) => ({ ...h, [id]: hist }));
  }

  function formatTokens(n) {
    if (n >= 1000) return (n / 1000).toFixed(1) + 'k';
    return String(n);
  }

  // --- Responsive layout ---
  const showDesktopSidebar = isDesktop && showHistory;
  const mainStyle = {
    ...styles.main,
    marginLeft: showDesktopSidebar ? 296 : 0,
    padding: isMobile ? '16px 12px' : '24px 32px',
  };

  return (
    <div style={styles.page}>
      {/* Desktop sidebar (always visible when open) */}
      {showDesktopSidebar && (
        <AnalysisHistory
          history={history}
          onSelect={handleHistorySelect}
          onDelete={handleDeleteHistory}
          onClear={handleClearHistory}
          onClose={() => setShowHistory(false)}
          isMobile={false}
        />
      )}

      {/* Mobile history drawer */}
      {isMobile && showHistory && (
        <AnalysisHistory
          history={history}
          onSelect={handleHistorySelect}
          onDelete={handleDeleteHistory}
          onClear={handleClearHistory}
          onClose={() => setShowHistory(false)}
          isMobile={true}
        />
      )}

      {/* Settings panel */}
      {showSettings && (
        <SettingsPanel
          settings={settings}
          onUpdate={setSettings}
          onClose={() => setShowSettings(false)}
          isMobile={isMobile}
        />
      )}

      {/* Alerts panel */}
      {showAlerts && (
        <AlertsPanel
          alerts={alerts}
          alertHistory={alertHistory}
          email={settings.email}
          onCreateAlert={handleCreateAlert}
          onUpdateAlert={handleUpdateAlert}
          onDeleteAlert={handleDeleteAlert}
          onRunAlert={handleRunAlert}
          onLoadHistory={handleLoadAlertHistory}
          onClose={() => { setShowAlerts(false); setHasUnreadAlerts(false); }}
          isMobile={isMobile}
        />
      )}

      <div style={mainStyle}>
        {/* Header */}
        <header style={styles.header}>
          <div style={styles.headerLeft}>
            <button
              onClick={() => setShowHistory(!showHistory)}
              style={styles.iconBtn}
              title="History"
            >
              {'\u2630'}
            </button>
            <h1 style={styles.title}>AI Stock Analyst</h1>
            <span style={styles.badge}>opus-4-6</span>
          </div>
          <div style={styles.headerRight}>
            <button
              onClick={() => setShowAlerts(!showAlerts)}
              style={styles.iconBtn}
              title="Alerts"
            >
              {'\u{1F514}'}
              {hasUnreadAlerts && <span style={styles.alertDot} />}
            </button>
            <button
              onClick={() => setShowSettings(!showSettings)}
              style={styles.iconBtn}
              title="Settings"
            >
              {'\u2699'}
            </button>
          </div>
        </header>

        {/* Widget Tabs */}
        <nav style={{ ...styles.nav, overflowX: isMobile ? 'auto' : 'visible' }}>
          {WIDGETS.map((w) => (
            <button
              key={w.id}
              onClick={() => setActiveWidget(w.id)}
              style={{
                ...styles.tab,
                ...(activeWidget === w.id ? styles.tabActive : {}),
                minWidth: isMobile ? 'auto' : undefined,
                whiteSpace: 'nowrap',
              }}
            >
              <span style={styles.tabIcon}>{w.icon}</span>
              {w.label}
            </button>
          ))}
        </nav>

        {/* Input Form */}
        <form onSubmit={handleSubmit} style={styles.form}>
          <textarea
            ref={textareaRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={widget.placeholder}
            rows={2}
            style={styles.textarea}
          />
          <div style={styles.formFooter}>
            <div style={styles.formMeta}>
              <span style={styles.charCount}>{input.length} chars</span>
              {input.length > 0 && (
                <button type="button" onClick={() => setInput('')} style={styles.clearBtn}>
                  Clear
                </button>
              )}
              <span style={styles.shortcutHint}>
                {isMobile ? '' : 'Ctrl+Enter to submit'}
              </span>
            </div>
            <button
              type="submit"
              disabled={loading || !input.trim()}
              style={{
                ...styles.submitBtn,
                opacity: loading || !input.trim() ? 0.5 : 1,
              }}
            >
              {loading ? 'Analyzing...' : 'Run Analysis'}
            </button>
          </div>
        </form>

        {/* Error */}
        {error && (
          <div style={styles.error}>
            <strong>Error:</strong> {error}
          </div>
        )}

        {/* Loading */}
        {loading && <LoadingSpinner onCancel={handleCancel} />}

        {/* Results */}
        {result && !loading && (
          <div style={{ animation: 'fadeSlideIn 0.3s ease-out' }}>
            {/* Metadata Bar */}
            {metadata && (
              <div style={styles.metadataBar}>
                <span style={styles.metaBadge}>{metadata.model}</span>
                <span style={styles.metaBadge}>{(metadata.response_time_ms / 1000).toFixed(1)}s</span>
                <span style={styles.metaBadge}>
                  {formatTokens(metadata.input_tokens)} in / {formatTokens(metadata.output_tokens)} out
                </span>
                {metadata.thinking_tokens > 0 && (
                  <span style={styles.metaBadge}>{formatTokens(metadata.thinking_tokens)} thinking</span>
                )}
              </div>
            )}

            {/* Thinking Block */}
            {thinking && (
              <div style={styles.thinkingSection}>
                <button
                  onClick={() => setShowThinking(!showThinking)}
                  style={styles.thinkingToggle}
                >
                  {showThinking ? '\u25BC Hide reasoning' : '\u25B6 Show reasoning'}
                </button>
                {showThinking && (
                  <pre style={styles.thinkingContent}>{thinking}</pre>
                )}
              </div>
            )}

            {/* Charts */}
            {charts.length > 0 && <ChartRenderer charts={charts} />}

            {/* Result Card */}
            <div style={styles.resultCard}>
              <div style={styles.resultHeader}>
                <h2 style={styles.resultTitle}>
                  {widget.icon} {widget.label} Analysis
                </h2>
                <button onClick={handleCopy} style={styles.copyBtn}>
                  {copied ? 'Copied!' : 'Copy'}
                </button>
              </div>
              <div style={styles.resultBody}>
                <MarkdownRenderer text={result} />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

const styles = {
  page: {
    minHeight: '100vh',
    backgroundColor: '#0a0a0a',
    color: '#e0e0e0',
    fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
  },
  main: {
    maxWidth: 900,
    margin: '0 auto',
    transition: 'margin-left 0.25s ease',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
    paddingTop: 8,
  },
  headerLeft: {
    display: 'flex',
    alignItems: 'center',
    gap: 12,
  },
  headerRight: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    fontSize: 22,
    fontWeight: 700,
    margin: 0,
    color: '#ffffff',
    letterSpacing: -0.5,
  },
  badge: {
    fontSize: 11,
    padding: '3px 8px',
    borderRadius: 4,
    backgroundColor: '#0a2a1a',
    color: '#4ade80',
    fontFamily: 'monospace',
    fontWeight: 600,
  },
  iconBtn: {
    position: 'relative',
    background: 'none',
    border: '1px solid transparent',
    color: '#a0a0a0',
    fontSize: 18,
    cursor: 'pointer',
    padding: '8px 10px',
    borderRadius: 8,
    transition: 'all 0.2s ease',
    minHeight: 44,
    minWidth: 44,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  alertDot: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 8,
    height: 8,
    borderRadius: '50%',
    backgroundColor: '#ef4444',
  },
  nav: {
    display: 'flex',
    gap: 6,
    marginBottom: 20,
    borderBottom: '1px solid #1a1a1a',
    paddingBottom: 10,
    scrollbarWidth: 'none',
  },
  tab: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    padding: '10px 16px',
    border: 'none',
    borderRadius: 8,
    cursor: 'pointer',
    fontSize: 14,
    fontWeight: 500,
    backgroundColor: 'transparent',
    color: '#666',
    transition: 'all 0.2s ease',
    minHeight: 44,
  },
  tabActive: {
    backgroundColor: '#1a1a1a',
    color: '#ffffff',
    boxShadow: '0 0 0 1px #2a2a2a',
  },
  tabIcon: {
    fontSize: 16,
  },
  form: {
    marginBottom: 20,
  },
  textarea: {
    width: '100%',
    padding: 14,
    border: '1px solid #2a2a2a',
    borderRadius: 12,
    fontSize: 14,
    resize: 'none',
    backgroundColor: '#121212',
    color: '#e0e0e0',
    fontFamily: 'inherit',
    outline: 'none',
    lineHeight: 1.5,
    boxSizing: 'border-box',
    transition: 'border-color 0.2s ease',
    minHeight: 64,
  },
  formFooter: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    gap: 12,
  },
  formMeta: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
  },
  charCount: {
    fontSize: 12,
    color: '#555',
    fontFamily: 'monospace',
  },
  clearBtn: {
    background: 'none',
    border: 'none',
    color: '#666',
    fontSize: 12,
    cursor: 'pointer',
    padding: '2px 6px',
    transition: 'color 0.15s',
  },
  shortcutHint: {
    fontSize: 11,
    color: '#444',
  },
  submitBtn: {
    padding: '12px 28px',
    border: 'none',
    borderRadius: 10,
    backgroundColor: '#2563eb',
    color: '#ffffff',
    fontSize: 14,
    fontWeight: 600,
    cursor: 'pointer',
    transition: 'all 0.2s ease',
    minHeight: 44,
  },
  error: {
    padding: 14,
    borderRadius: 10,
    backgroundColor: '#1a0a0a',
    border: '1px solid #3a1a1a',
    color: '#f87171',
    fontSize: 14,
    marginBottom: 16,
    lineHeight: 1.5,
  },
  metadataBar: {
    display: 'flex',
    gap: 8,
    flexWrap: 'wrap',
    marginBottom: 14,
  },
  metaBadge: {
    fontSize: 11,
    padding: '3px 10px',
    borderRadius: 6,
    backgroundColor: '#1a1a1a',
    color: '#888',
    fontFamily: 'monospace',
    border: '1px solid #222',
  },
  thinkingSection: {
    marginBottom: 14,
  },
  thinkingToggle: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    padding: '8px 14px',
    border: '1px solid #2a2a2a',
    borderRadius: 8,
    backgroundColor: '#121212',
    color: '#8888cc',
    fontSize: 13,
    cursor: 'pointer',
    transition: 'all 0.2s ease',
    minHeight: 36,
  },
  thinkingContent: {
    marginTop: 8,
    padding: 14,
    borderRadius: 10,
    backgroundColor: '#0f0f1e',
    border: '1px solid #1a1a3a',
    color: '#9999cc',
    fontSize: 13,
    fontFamily: 'monospace',
    whiteSpace: 'pre-wrap',
    wordBreak: 'break-word',
    maxHeight: 300,
    overflow: 'auto',
    lineHeight: 1.5,
  },
  resultCard: {
    backgroundColor: '#121212',
    border: '1px solid #2a2a2a',
    borderRadius: 12,
    overflow: 'hidden',
  },
  resultHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '14px 18px',
    borderBottom: '1px solid #1a1a1a',
    backgroundColor: '#0f0f0f',
  },
  resultTitle: {
    fontSize: 15,
    fontWeight: 600,
    margin: 0,
    color: '#ffffff',
  },
  copyBtn: {
    padding: '5px 14px',
    border: '1px solid #333',
    borderRadius: 6,
    backgroundColor: 'transparent',
    color: '#a0a0a0',
    fontSize: 12,
    cursor: 'pointer',
    transition: 'all 0.2s ease',
    minHeight: 32,
  },
  resultBody: {
    padding: 20,
    fontSize: 14,
    lineHeight: 1.7,
  },
};
