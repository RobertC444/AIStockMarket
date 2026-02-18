import React from 'react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  LineChart,
  Line,
  Legend,
} from 'recharts';

const CHART_COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4', '#84cc16'];

const tooltipStyle = {
  backgroundColor: '#1a1a1a',
  border: '1px solid #333',
  borderRadius: 8,
  color: '#e0e0e0',
  fontSize: 13,
};

function renderPieChart(data, title) {
  return (
    <div style={styles.chartCard}>
      {title && <div style={styles.chartTitle}>{title}</div>}
      <ResponsiveContainer width="100%" height={280}>
        <PieChart>
          <Pie
            data={data}
            cx="50%"
            cy="50%"
            outerRadius={100}
            dataKey="value"
            nameKey="name"
            label={({ name, value }) => `${name}: ${value}%`}
            labelLine={{ stroke: '#666' }}
          >
            {data.map((_, idx) => (
              <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
            ))}
          </Pie>
          <Tooltip contentStyle={tooltipStyle} />
          <Legend wrapperStyle={{ color: '#a0a0a0', fontSize: 12 }} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}

function renderBarChart(data, title) {
  const keys = data.length > 0 ? Object.keys(data[0]).filter((k) => k !== 'name') : [];
  return (
    <div style={styles.chartCard}>
      {title && <div style={styles.chartTitle}>{title}</div>}
      <ResponsiveContainer width="100%" height={280}>
        <BarChart data={data} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#2a2a2a" />
          <XAxis dataKey="name" tick={{ fill: '#a0a0a0', fontSize: 12 }} />
          <YAxis tick={{ fill: '#a0a0a0', fontSize: 12 }} />
          <Tooltip contentStyle={tooltipStyle} />
          <Legend wrapperStyle={{ color: '#a0a0a0', fontSize: 12 }} />
          {keys.map((key, idx) => (
            <Bar key={key} dataKey={key} fill={CHART_COLORS[idx % CHART_COLORS.length]} radius={[4, 4, 0, 0]} />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

function renderLineChart(data, title) {
  const keys = data.length > 0 ? Object.keys(data[0]).filter((k) => k !== 'name' && k !== 'date' && k !== 'period') : [];
  const xKey = data[0]?.date ? 'date' : data[0]?.period ? 'period' : 'name';
  return (
    <div style={styles.chartCard}>
      {title && <div style={styles.chartTitle}>{title}</div>}
      <ResponsiveContainer width="100%" height={280}>
        <LineChart data={data} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#2a2a2a" />
          <XAxis dataKey={xKey} tick={{ fill: '#a0a0a0', fontSize: 12 }} />
          <YAxis tick={{ fill: '#a0a0a0', fontSize: 12 }} />
          <Tooltip contentStyle={tooltipStyle} />
          <Legend wrapperStyle={{ color: '#a0a0a0', fontSize: 12 }} />
          {keys.map((key, idx) => (
            <Line key={key} type="monotone" dataKey={key} stroke={CHART_COLORS[idx % CHART_COLORS.length]} strokeWidth={2} dot={{ r: 3 }} />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

// Detect chart type based on widget and data shape
function detectChartType(widget, data) {
  if (!Array.isArray(data) || data.length === 0) return null;

  if (widget === 'portfolio') return 'pie';
  if (widget === 'macro') return 'line';
  if (widget === 'watchlist') return 'bar';
  if (widget === 'news') return 'bar';

  // Auto-detect: if all items have "value" → pie, if items have date/period → line, else bar
  const hasValue = data.every((d) => 'value' in d && 'name' in d);
  const hasDate = data.some((d) => 'date' in d || 'period' in d);
  if (hasValue && data.length <= 10) return 'pie';
  if (hasDate) return 'line';
  return 'bar';
}

// Extract JSON blocks from text, return { charts, cleanedText }
export function extractChartData(text, widget) {
  const charts = [];
  const jsonBlockRegex = /```json\s*\n([\s\S]*?)```/g;
  let cleanedText = text;
  let match;

  while ((match = jsonBlockRegex.exec(text)) !== null) {
    try {
      const parsed = JSON.parse(match[1]);
      const chartData = parsed.data || parsed;
      const title = parsed.title || null;

      if (Array.isArray(chartData) && chartData.length > 0) {
        const chartType = parsed.type || detectChartType(widget, chartData);
        charts.push({ data: chartData, type: chartType, title });
      }
    } catch {
      // Not valid JSON, skip
    }
    cleanedText = cleanedText.replace(match[0], '');
  }

  return { charts, cleanedText: cleanedText.trim() };
}

export default function ChartRenderer({ charts }) {
  if (!charts || charts.length === 0) return null;

  return (
    <div style={styles.container}>
      {charts.map((chart, idx) => {
        switch (chart.type) {
          case 'pie':
            return <React.Fragment key={idx}>{renderPieChart(chart.data, chart.title)}</React.Fragment>;
          case 'line':
            return <React.Fragment key={idx}>{renderLineChart(chart.data, chart.title)}</React.Fragment>;
          case 'bar':
          default:
            return <React.Fragment key={idx}>{renderBarChart(chart.data, chart.title)}</React.Fragment>;
        }
      })}
    </div>
  );
}

const styles = {
  container: {
    display: 'flex',
    flexDirection: 'column',
    gap: 16,
    marginBottom: 16,
  },
  chartCard: {
    backgroundColor: '#1a1a1a',
    border: '1px solid #2a2a2a',
    borderRadius: 12,
    padding: 16,
  },
  chartTitle: {
    fontSize: 14,
    fontWeight: 600,
    color: '#ffffff',
    marginBottom: 12,
  },
};
