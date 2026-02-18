import Database from 'better-sqlite3';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const DB_PATH = './data/analyses.db';

mkdirSync(dirname(DB_PATH), { recursive: true });

const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

db.exec(`
  CREATE TABLE IF NOT EXISTS analyses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    widget TEXT NOT NULL,
    query TEXT NOT NULL,
    response TEXT NOT NULL,
    thinking TEXT,
    model TEXT,
    input_tokens INTEGER DEFAULT 0,
    output_tokens INTEGER DEFAULT 0,
    thinking_tokens INTEGER DEFAULT 0,
    response_time_ms INTEGER DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS alerts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    widget TEXT NOT NULL DEFAULT 'portfolio',
    prompt TEXT NOT NULL,
    schedule_hours INTEGER NOT NULL DEFAULT 4,
    email TEXT,
    enabled INTEGER NOT NULL DEFAULT 1,
    last_run TEXT,
    last_result TEXT,
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS alert_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    alert_id INTEGER NOT NULL,
    result TEXT NOT NULL,
    thinking TEXT,
    severity TEXT NOT NULL DEFAULT 'info',
    emailed INTEGER NOT NULL DEFAULT 0,
    created_at TEXT DEFAULT (datetime('now')),
    FOREIGN KEY (alert_id) REFERENCES alerts(id) ON DELETE CASCADE
  );
`);

// --- Analyses ---

export function saveAnalysis({ widget, query, response, thinking, model, input_tokens, output_tokens, thinking_tokens, response_time_ms }) {
  const stmt = db.prepare(`
    INSERT INTO analyses (widget, query, response, thinking, model, input_tokens, output_tokens, thinking_tokens, response_time_ms)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const info = stmt.run(widget, query, response, thinking || null, model, input_tokens || 0, output_tokens || 0, thinking_tokens || 0, response_time_ms || 0);
  return info.lastInsertRowid;
}

export function getAnalyses(limit = 50) {
  return db.prepare('SELECT * FROM analyses ORDER BY created_at DESC LIMIT ?').all(limit);
}

export function deleteAnalysis(id) {
  return db.prepare('DELETE FROM analyses WHERE id = ?').run(id);
}

export function clearAnalyses() {
  return db.prepare('DELETE FROM analyses').run();
}

// --- Alerts ---

export function createAlert({ name, widget, prompt, schedule_hours, email }) {
  const stmt = db.prepare(`
    INSERT INTO alerts (name, widget, prompt, schedule_hours, email)
    VALUES (?, ?, ?, ?, ?)
  `);
  const info = stmt.run(name, widget || 'portfolio', prompt, schedule_hours || 4, email || null);
  return getAlert(info.lastInsertRowid);
}

export function getAlerts() {
  return db.prepare('SELECT * FROM alerts ORDER BY created_at DESC').all();
}

export function getAlert(id) {
  return db.prepare('SELECT * FROM alerts WHERE id = ?').get(id);
}

export function getEnabledAlerts() {
  return db.prepare('SELECT * FROM alerts WHERE enabled = 1').all();
}

export function updateAlert(id, fields) {
  const allowed = ['name', 'widget', 'prompt', 'schedule_hours', 'email', 'enabled', 'last_run', 'last_result'];
  const updates = [];
  const values = [];
  for (const key of allowed) {
    if (key in fields) {
      updates.push(`${key} = ?`);
      values.push(fields[key]);
    }
  }
  if (updates.length === 0) return getAlert(id);
  values.push(id);
  db.prepare(`UPDATE alerts SET ${updates.join(', ')} WHERE id = ?`).run(...values);
  return getAlert(id);
}

export function deleteAlert(id) {
  return db.prepare('DELETE FROM alerts WHERE id = ?').run(id);
}

// --- Alert History ---

export function saveAlertRun({ alert_id, result, thinking, severity, emailed }) {
  const stmt = db.prepare(`
    INSERT INTO alert_history (alert_id, result, thinking, severity, emailed)
    VALUES (?, ?, ?, ?, ?)
  `);
  return stmt.run(alert_id, result, thinking || null, severity || 'info', emailed ? 1 : 0);
}

export function getAlertHistory(alert_id, limit = 20) {
  return db.prepare('SELECT * FROM alert_history WHERE alert_id = ? ORDER BY created_at DESC LIMIT ?').all(alert_id, limit);
}

export default db;
