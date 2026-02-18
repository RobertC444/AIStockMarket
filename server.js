import Anthropic from '@anthropic-ai/sdk';
import http from 'node:http';
import {
  saveAnalysis, getAnalyses, deleteAnalysis, clearAnalyses,
  createAlert, getAlerts, getAlert, updateAlert, deleteAlert,
  getAlertHistory, saveAlertRun,
} from './src/db.js';
import { startAlertScheduler, runAlert, parseSeverity, createMailTransport, sendAlertEmail } from './src/alerts.js';

const client = new Anthropic();

const SYSTEM_PROMPT = `You are a senior equity research analyst with deep expertise in fundamental analysis, technical analysis, and macroeconomic trends. You provide clear, data-driven insights.

When analyzing stocks or markets:
- Lead with your conclusion, then support it with evidence
- Distinguish between facts and your interpretation
- Flag key risks and uncertainties
- Use specific numbers and timeframes when possible
- If you lack sufficient data, say so rather than speculate`;

const WIDGET_PROMPTS = {
  portfolio: { contextTag: 'portfolio_holdings', taskTag: 'portfolio_analysis', outputTag: 'portfolio_report' },
  news: { contextTag: 'market_news', taskTag: 'news_analysis', outputTag: 'news_report' },
  macro: { contextTag: 'economic_data', taskTag: 'macro_analysis', outputTag: 'macro_report' },
  watchlist: { contextTag: 'watchlist_stocks', taskTag: 'watchlist_analysis', outputTag: 'watchlist_report' },
};

const CHART_INSTRUCTIONS = {
  portfolio: '\n\nWhen discussing allocation or holdings data, include a ```json block with chart data in this format: {"type":"pie","title":"Portfolio Allocation","data":[{"name":"AAPL","value":40},{"name":"MSFT","value":30}]}',
  watchlist: '\n\nWhen comparing stocks with numerical metrics, include a ```json block with chart data in this format: {"type":"bar","title":"Stock Comparison","data":[{"name":"NVDA","pe":65,"growth":40},{"name":"AMD","pe":45,"growth":25}]}',
  macro: '\n\nWhen discussing trends over time, include a ```json block with chart data in this format: {"type":"line","title":"Rate Trend","data":[{"period":"Q1","rate":5.25},{"period":"Q2","rate":5.0}]}',
  news: '\n\nWhen assessing market sentiment, include a ```json block with chart data in this format: {"type":"bar","title":"Sentiment Analysis","data":[{"name":"Bullish","count":5},{"name":"Neutral","count":3},{"name":"Bearish","count":2}]}',
};

const DETAIL_PROMPTS = {
  concise: 'Be brief and direct. Use 3-5 bullet points max. No lengthy explanations.',
  standard: 'Provide your analysis in clear sections with headers. Use bullet points for key metrics. End with a summary and risk assessment.',
  detailed: 'Provide a comprehensive analysis with detailed sub-sections, thorough data, multiple perspectives, and extensive risk assessment. Be thorough.',
};

function buildPrompt(widget, userMessage, contextData, customContext, detailLevel) {
  const config = WIDGET_PROMPTS[widget] || WIDGET_PROMPTS.portfolio;
  const detail = DETAIL_PROMPTS[detailLevel] || DETAIL_PROMPTS.standard;
  const chartInstr = CHART_INSTRUCTIONS[widget] || '';

  let prompt = '';

  if (customContext) {
    prompt += `<investor_context>\n${customContext}\n</investor_context>\n\n`;
  }

  if (contextData) {
    prompt += `<${config.contextTag}>\n${contextData}\n</${config.contextTag}>\n\n`;
  }

  prompt += `<${config.taskTag}>\n${userMessage}\n</${config.taskTag}>\n\n`;
  prompt += `<${config.outputTag}>\n${detail}${chartInstr}\n</${config.outputTag}>`;

  return prompt;
}

function readBody(req) {
  return new Promise((resolve) => {
    let body = '';
    req.on('data', (chunk) => (body += chunk));
    req.on('end', () => resolve(body));
  });
}

function json(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
}

function parseUrl(url) {
  const [path, query] = url.split('?');
  const segments = path.split('/').filter(Boolean);
  return { path, segments, query };
}

// --- Handlers ---

async function handleAnalysis(req, res) {
  const body = JSON.parse(await readBody(req));
  const {
    message,
    widget = 'portfolio',
    context = null,
    thinkingBudget = 5000,
    maxTokens = 8000,
    detailLevel = 'standard',
    customContext = null,
  } = body;

  const prompt = buildPrompt(widget, message, context, customContext, detailLevel);
  const startTime = Date.now();

  try {
    const response = await client.messages.create({
      model: 'claude-opus-4-6',
      max_tokens: maxTokens,
      thinking: { type: 'enabled', budget_tokens: Math.max(1024, thinkingBudget) },
      system: SYSTEM_PROMPT,
      messages: [{ role: 'user', content: prompt }],
    });

    const responseTimeMs = Date.now() - startTime;

    const thinking = response.content.filter((b) => b.type === 'thinking').map((b) => b.thinking).join('\n');
    const text = response.content.filter((b) => b.type === 'text').map((b) => b.text).join('\n');

    const usage = response.usage || {};
    const result = {
      text,
      thinking,
      model: response.model,
      response_time_ms: responseTimeMs,
      input_tokens: usage.input_tokens || 0,
      output_tokens: usage.output_tokens || 0,
      thinking_tokens: usage.cache_creation_input_tokens || 0,
    };

    // Save to SQLite
    const id = saveAnalysis({
      widget,
      query: message,
      response: text,
      thinking,
      model: response.model,
      input_tokens: result.input_tokens,
      output_tokens: result.output_tokens,
      thinking_tokens: result.thinking_tokens,
      response_time_ms: responseTimeMs,
    });

    result.id = id;
    json(res, 200, result);
  } catch (err) {
    json(res, 500, { error: err.message });
  }
}

function handleGetHistory(req, res) {
  const analyses = getAnalyses(50);
  json(res, 200, analyses);
}

function handleDeleteHistory(req, res, id) {
  if (id === 'all') {
    clearAnalyses();
  } else {
    deleteAnalysis(Number(id));
  }
  json(res, 200, { ok: true });
}

function handleGetAlerts(req, res) {
  json(res, 200, getAlerts());
}

async function handleCreateAlert(req, res) {
  const body = JSON.parse(await readBody(req));
  const alert = createAlert(body);
  json(res, 201, alert);
}

async function handleUpdateAlert(req, res, id) {
  const body = JSON.parse(await readBody(req));
  const alert = updateAlert(Number(id), body);
  json(res, 200, alert);
}

function handleDeleteAlert(req, res, id) {
  deleteAlert(Number(id));
  json(res, 200, { ok: true });
}

function handleGetAlertHistory(req, res, id) {
  json(res, 200, getAlertHistory(Number(id)));
}

async function handleRunAlertNow(req, res, id) {
  const alert = getAlert(Number(id));
  if (!alert) return json(res, 404, { error: 'Alert not found' });

  try {
    const { text, thinking } = await runAlert(alert);
    const severity = parseSeverity(text);

    let emailed = false;
    if (severity !== 'info' && alert.email) {
      const transport = createMailTransport();
      if (transport) {
        try {
          emailed = await sendAlertEmail(transport, {
            to: alert.email,
            alertName: alert.name,
            severity,
            result: text,
          });
        } catch (e) {
          console.error('Email send failed:', e.message);
        }
      }
    }

    saveAlertRun({ alert_id: alert.id, result: text, thinking, severity, emailed });
    updateAlert(alert.id, { last_run: new Date().toISOString(), last_result: severity });

    json(res, 200, { text, thinking, severity, emailed });
  } catch (err) {
    json(res, 500, { error: err.message });
  }
}

// --- Router ---

const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    return res.end();
  }

  const { segments } = parseUrl(req.url);
  // segments: ['api', 'resource', 'id', ...]

  try {
    if (segments[0] !== 'api') return json(res, 404, { error: 'Not found' });

    const resource = segments[1];
    const id = segments[2];
    const sub = segments[3];

    // POST /api/analyze
    if (resource === 'analyze' && req.method === 'POST') return handleAnalysis(req, res);

    // GET /api/history
    if (resource === 'history' && req.method === 'GET') return handleGetHistory(req, res);

    // DELETE /api/history/:id or /api/history/all
    if (resource === 'history' && req.method === 'DELETE' && id) return handleDeleteHistory(req, res, id);

    // GET /api/alerts
    if (resource === 'alerts' && req.method === 'GET' && !id) return handleGetAlerts(req, res);

    // POST /api/alerts
    if (resource === 'alerts' && req.method === 'POST' && !id) return handleCreateAlert(req, res);

    // PUT /api/alerts/:id
    if (resource === 'alerts' && req.method === 'PUT' && id && !sub) return handleUpdateAlert(req, res, id);

    // DELETE /api/alerts/:id
    if (resource === 'alerts' && req.method === 'DELETE' && id) return handleDeleteAlert(req, res, id);

    // GET /api/alerts/:id/history
    if (resource === 'alerts' && req.method === 'GET' && id && sub === 'history') return handleGetAlertHistory(req, res, id);

    // POST /api/alerts/:id/run
    if (resource === 'alerts' && req.method === 'POST' && id && sub === 'run') return handleRunAlertNow(req, res, id);

    json(res, 404, { error: 'Not found' });
  } catch (err) {
    console.error('Server error:', err);
    json(res, 500, { error: err.message });
  }
});

// Start server and alert scheduler
server.listen(3001, () => {
  console.log('API server running on http://localhost:3001');
  startAlertScheduler();
});
