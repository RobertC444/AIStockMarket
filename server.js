import Anthropic from '@anthropic-ai/sdk';
import http from 'node:http';

const client = new Anthropic();

const SYSTEM_PROMPT = `You are a senior equity research analyst with deep expertise in fundamental analysis, technical analysis, and macroeconomic trends. You provide clear, data-driven insights.

When analyzing stocks or markets:
- Lead with your conclusion, then support it with evidence
- Distinguish between facts and your interpretation
- Flag key risks and uncertainties
- Use specific numbers and timeframes when possible
- If you lack sufficient data, say so rather than speculate`;

const WIDGET_PROMPTS = {
  portfolio: {
    system: SYSTEM_PROMPT,
    contextTag: 'portfolio_holdings',
    taskTag: 'portfolio_analysis',
    outputTag: 'portfolio_report',
  },
  news: {
    system: SYSTEM_PROMPT,
    contextTag: 'market_news',
    taskTag: 'news_analysis',
    outputTag: 'news_report',
  },
  macro: {
    system: SYSTEM_PROMPT,
    contextTag: 'economic_data',
    taskTag: 'macro_analysis',
    outputTag: 'macro_report',
  },
  watchlist: {
    system: SYSTEM_PROMPT,
    contextTag: 'watchlist_stocks',
    taskTag: 'watchlist_analysis',
    outputTag: 'watchlist_report',
  },
};

function buildPrompt(widget, userMessage, contextData) {
  const config = WIDGET_PROMPTS[widget] || WIDGET_PROMPTS.portfolio;

  let prompt = '';

  if (contextData) {
    prompt += `<${config.contextTag}>\n${contextData}\n</${config.contextTag}>\n\n`;
  }

  prompt += `<${config.taskTag}>\n${userMessage}\n</${config.taskTag}>\n\n`;
  prompt += `<${config.outputTag}>\nProvide your analysis in clear sections with headers. Use bullet points for key metrics. End with a summary and risk assessment.\n</${config.outputTag}>`;

  return prompt;
}

async function handleAnalysis(req, res) {
  let body = '';
  for await (const chunk of req) body += chunk;

  const { message, widget = 'portfolio', context = null } = JSON.parse(body);
  const config = WIDGET_PROMPTS[widget] || WIDGET_PROMPTS.portfolio;
  const prompt = buildPrompt(widget, message, context);

  try {
    const response = await client.messages.create({
      model: 'claude-opus-4-6',
      max_tokens: 8000,
      thinking: {
        type: 'enabled',
        budget_tokens: 5000,
      },
      system: config.system,
      messages: [{ role: 'user', content: prompt }],
    });

    const thinking = response.content
      .filter((block) => block.type === 'thinking')
      .map((block) => block.thinking)
      .join('\n');

    const text = response.content
      .filter((block) => block.type === 'text')
      .map((block) => block.text)
      .join('\n');

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ text, thinking, model: response.model }));
  } catch (err) {
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: err.message }));
  }
}

const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    return res.end();
  }

  if (req.method === 'POST' && req.url === '/api/analyze') {
    return handleAnalysis(req, res);
  }

  res.writeHead(404);
  res.end('Not found');
});

server.listen(3001, () => {
  console.log('API server running on http://localhost:3001');
});
