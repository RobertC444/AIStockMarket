import React from 'react';

const COLORS = {
  positive: '#10b981',
  negative: '#ef4444',
  neutral: '#3b82f6',
  code: '#a78bfa',
};

function highlightFinancialData(text) {
  const parts = [];
  let lastIndex = 0;
  // Match: +12.5%, -3.2%, $1,234.56, $12M, etc.
  const regex = /([+-]?\$[\d,.]+[BMKbmk]?|[+-]?\d+\.?\d*%)/g;
  let match;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const val = match[0];
    const isNeg = val.startsWith('-');
    const isPos = val.startsWith('+') || (!isNeg && val.includes('$'));
    const color = isNeg ? COLORS.negative : isPos ? COLORS.positive : COLORS.neutral;
    parts.push(
      <span key={match.index} style={{ color, fontWeight: 600 }}>
        {val}
      </span>
    );
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }

  return parts.length > 0 ? parts : [text];
}

function parseInline(text) {
  const tokens = [];
  let remaining = text;
  let key = 0;

  while (remaining.length > 0) {
    // Bold
    const boldMatch = remaining.match(/\*\*(.+?)\*\*/);
    // Italic
    const italicMatch = remaining.match(/\*(.+?)\*/);
    // Inline code
    const codeMatch = remaining.match(/`([^`]+)`/);

    const matches = [
      boldMatch && { type: 'bold', match: boldMatch },
      italicMatch && !boldMatch?.index?.toString() === italicMatch?.index?.toString() && { type: 'italic', match: italicMatch },
      codeMatch && { type: 'code', match: codeMatch },
    ].filter(Boolean);

    if (matches.length === 0) {
      tokens.push(...highlightFinancialData(remaining));
      break;
    }

    // Pick earliest match
    matches.sort((a, b) => a.match.index - b.match.index);
    const earliest = matches[0];

    if (earliest.match.index > 0) {
      tokens.push(...highlightFinancialData(remaining.slice(0, earliest.match.index)));
    }

    if (earliest.type === 'bold') {
      tokens.push(
        <strong key={`b${key++}`} style={{ color: '#ffffff' }}>
          {highlightFinancialData(earliest.match[1])}
        </strong>
      );
    } else if (earliest.type === 'italic') {
      tokens.push(
        <em key={`i${key++}`} style={{ color: '#c0c0c0' }}>
          {earliest.match[1]}
        </em>
      );
    } else if (earliest.type === 'code') {
      tokens.push(
        <code key={`c${key++}`} style={inlineCodeStyle}>
          {earliest.match[1]}
        </code>
      );
    }

    remaining = remaining.slice(earliest.match.index + earliest.match[0].length);
  }

  return tokens;
}

const inlineCodeStyle = {
  backgroundColor: '#2a2a3e',
  color: COLORS.code,
  padding: '1px 6px',
  borderRadius: 4,
  fontSize: '0.9em',
  fontFamily: 'monospace',
};

export default function MarkdownRenderer({ text }) {
  if (!text) return null;

  const lines = text.split('\n');
  const elements = [];
  let i = 0;
  let key = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Horizontal rule
    if (/^---+$/.test(line.trim())) {
      elements.push(<hr key={key++} style={{ border: 'none', borderTop: '1px solid #333', margin: '16px 0' }} />);
      i++;
      continue;
    }

    // Headers
    const h2Match = line.match(/^##\s+(.+)/);
    if (h2Match) {
      elements.push(
        <h2 key={key++} style={{ fontSize: 18, fontWeight: 600, color: '#ffffff', margin: '20px 0 8px 0' }}>
          {parseInline(h2Match[1])}
        </h2>
      );
      i++;
      continue;
    }

    const h3Match = line.match(/^###\s+(.+)/);
    if (h3Match) {
      elements.push(
        <h3 key={key++} style={{ fontSize: 16, fontWeight: 600, color: '#e0e0e0', margin: '16px 0 6px 0' }}>
          {parseInline(h3Match[1])}
        </h3>
      );
      i++;
      continue;
    }

    // Check for risk assessment sections
    const isRiskSection = /risk|warning|caution|danger/i.test(line);

    // Unordered list
    if (/^[\s]*[-*]\s/.test(line)) {
      const items = [];
      while (i < lines.length && /^[\s]*[-*]\s/.test(lines[i])) {
        const content = lines[i].replace(/^[\s]*[-*]\s+/, '');
        items.push(
          <li key={`li${key++}`} style={{ marginBottom: 4, lineHeight: 1.6 }}>
            {parseInline(content)}
          </li>
        );
        i++;
      }
      elements.push(
        <ul key={key++} style={{ margin: '8px 0', paddingLeft: 20, listStyle: 'disc' }}>
          {items}
        </ul>
      );
      continue;
    }

    // Ordered list
    if (/^\d+\.\s/.test(line)) {
      const items = [];
      while (i < lines.length && /^\d+\.\s/.test(lines[i])) {
        const content = lines[i].replace(/^\d+\.\s+/, '');
        items.push(
          <li key={`oli${key++}`} style={{ marginBottom: 4, lineHeight: 1.6 }}>
            {parseInline(content)}
          </li>
        );
        i++;
      }
      elements.push(
        <ol key={key++} style={{ margin: '8px 0', paddingLeft: 20 }}>
          {items}
        </ol>
      );
      continue;
    }

    // Empty line
    if (line.trim() === '') {
      i++;
      continue;
    }

    // Regular paragraph — with risk highlight
    const paragraphStyle = isRiskSection
      ? { margin: '8px 0', lineHeight: 1.7, borderLeft: '3px solid #f59e0b', paddingLeft: 12, backgroundColor: '#1a1a0a', borderRadius: '0 8px 8px 0', padding: '8px 12px' }
      : { margin: '8px 0', lineHeight: 1.7 };

    elements.push(
      <p key={key++} style={paragraphStyle}>
        {parseInline(line)}
      </p>
    );
    i++;
  }

  return <div>{elements}</div>;
}
