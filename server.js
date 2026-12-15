// Expense & Budget Manager — REST API server
// Copyright (c) 2026 Aariz Rafi. All rights reserved.
// Run: node server.js   (Node.js 22.5+ — no npm packages needed)
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { db, hashPassword, verifyPassword } = require('./db');

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC = path.join(__dirname, 'public');
const sessions = new Map(); // token -> user
const routes = [];

function route(method, pattern, handler, open = false) {
  const re = new RegExp('^' + pattern.replace(':id', '(\\d+)') + '$');
  routes.push({ method, re, handler, open });
}
function send(res, code, data) {
  res.writeHead(code, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(data));
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', c => { raw += c; if (raw.length > 1e6) req.destroy(); });
    req.on('end', () => { try { resolve(raw ? JSON.parse(raw) : {}); } catch { reject(new Error('Invalid JSON')); } });
  });
}
const num = v => (v === undefined || v === null || v === '' ? null : Number(v));
const str = v => (v === undefined || v === null || v === '' ? null : String(v).trim());
function currentUser(req) {
  const token = (req.headers.authorization || '').replace('Bearer ', '');
  return sessions.get(token);
}

// ---------- Auth ----------
route('POST', '/api/auth/register', async (req, res) => {
  const { name, email, password } = await readBody(req);
  if (!name || !email || !password || password.length < 6) return send(res, 400, { errors: ['name, email and a 6+ character password are required'] });
  if (db.prepare('SELECT id FROM users WHERE email = ?').get(email)) return send(res, 409, { errors: ['email already registered'] });
  const r = db.prepare('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)').run(name, email, hashPassword(password));
  const token = crypto.randomBytes(24).toString('hex');
  sessions.set(token, { id: Number(r.lastInsertRowid), name, email });
  send(res, 201, { token, user: { name, email } });
}, true);

route('POST', '/api/auth/login', async (req, res) => {
  const { email, password } = await readBody(req);
  const u = db.prepare('SELECT * FROM users WHERE email = ?').get(email || '');
  if (!u || !verifyPassword(password || '', u.password_hash)) return send(res, 401, { errors: ['wrong email or password'] });
  const token = crypto.randomBytes(24).toString('hex');
  sessions.set(token, { id: u.id, name: u.name, email: u.email });
  send(res, 200, { token, user: { name: u.name, email: u.email } });
}, true);

route('POST', '/api/auth/logout', (req, res) => {
  sessions.delete((req.headers.authorization || '').replace('Bearer ', ''));
  send(res, 200, { ok: true });
});

route('GET', '/api/auth/me', (req, res) => send(res, 200, currentUser(req)));

// ---------- Accounts ----------
function validateAccount(b) {
  const errors = [];
  if (b.name === undefined || b.name === null || String(b.name).trim() === '') errors.push('name is required');
  if (b.type && !["Cash", "Bank", "Wallet"].includes(b.type)) errors.push('type must be one of: Cash, Bank, Wallet');
  if (b.balance != null && b.balance !== '' && isNaN(Number(b.balance))) errors.push('balance must be a number');
  return errors;
}

route('GET', '/api/accounts', (req, res, query) => {
  const s = '%' + (query.get('q') || '') + '%';
  send(res, 200, db.prepare('SELECT * FROM accounts WHERE name LIKE ? ORDER BY id DESC').all(s));
});

route('GET', '/api/accounts/:id', (req, res, query, id) => {
  const row = db.prepare('SELECT * FROM accounts WHERE id = ?').get(id);
  row ? send(res, 200, row) : send(res, 404, { error: 'Account not found' });
});

route('POST', '/api/accounts', async (req, res) => {
  const b = await readBody(req);
  const errors = validateAccount(b);
  if (errors.length) return send(res, 400, { errors });
  const r = db.prepare('INSERT INTO accounts (name, type, balance) VALUES (?, ?, ?)').run(str(b.name), str(b.type), num(b.balance));
  send(res, 201, db.prepare('SELECT * FROM accounts WHERE id = ?').get(r.lastInsertRowid));
});

route('PUT', '/api/accounts/:id', async (req, res, query, id) => {
  if (!db.prepare('SELECT id FROM accounts WHERE id = ?').get(id)) return send(res, 404, { error: 'Account not found' });
  const b = await readBody(req);
  const errors = validateAccount(b);
  if (errors.length) return send(res, 400, { errors });
  db.prepare('UPDATE accounts SET name = ?, type = ?, balance = ? WHERE id = ?').run(str(b.name), str(b.type), num(b.balance), id);
  send(res, 200, db.prepare('SELECT * FROM accounts WHERE id = ?').get(id));
});

route('DELETE', '/api/accounts/:id', (req, res, query, id) => {
  const r = db.prepare('DELETE FROM accounts WHERE id = ?').run(id);
  r.changes ? send(res, 200, { deleted: id }) : send(res, 404, { error: 'Account not found' });
});

// ---------- Budgets ----------
function validateBudget(b) {
  const errors = [];
  if (b.category === undefined || b.category === null || String(b.category).trim() === '') errors.push('category is required');
  if (b.monthly_limit === undefined || b.monthly_limit === null || String(b.monthly_limit).trim() === '') errors.push('monthly_limit is required');
  if (b.monthly_limit != null && b.monthly_limit !== '' && isNaN(Number(b.monthly_limit))) errors.push('monthly_limit must be a number');
  return errors;
}

route('GET', '/api/budgets', (req, res, query) => {
  const s = '%' + (query.get('q') || '') + '%';
  send(res, 200, db.prepare('SELECT * FROM budgets WHERE category LIKE ? ORDER BY id DESC').all(s));
});

route('GET', '/api/budgets/:id', (req, res, query, id) => {
  const row = db.prepare('SELECT * FROM budgets WHERE id = ?').get(id);
  row ? send(res, 200, row) : send(res, 404, { error: 'Budget not found' });
});

route('POST', '/api/budgets', async (req, res) => {
  const b = await readBody(req);
  const errors = validateBudget(b);
  if (errors.length) return send(res, 400, { errors });
  const r = db.prepare('INSERT INTO budgets (category, monthly_limit) VALUES (?, ?)').run(str(b.category), num(b.monthly_limit));
  send(res, 201, db.prepare('SELECT * FROM budgets WHERE id = ?').get(r.lastInsertRowid));
});

route('PUT', '/api/budgets/:id', async (req, res, query, id) => {
  if (!db.prepare('SELECT id FROM budgets WHERE id = ?').get(id)) return send(res, 404, { error: 'Budget not found' });
  const b = await readBody(req);
  const errors = validateBudget(b);
  if (errors.length) return send(res, 400, { errors });
  db.prepare('UPDATE budgets SET category = ?, monthly_limit = ? WHERE id = ?').run(str(b.category), num(b.monthly_limit), id);
  send(res, 200, db.prepare('SELECT * FROM budgets WHERE id = ?').get(id));
});

route('DELETE', '/api/budgets/:id', (req, res, query, id) => {
  const r = db.prepare('DELETE FROM budgets WHERE id = ?').run(id);
  r.changes ? send(res, 200, { deleted: id }) : send(res, 404, { error: 'Budget not found' });
});

// ---------- Transactions ----------
function validateTransaction(b) {
  const errors = [];
  if (b.account === undefined || b.account === null || String(b.account).trim() === '') errors.push('account is required');
  if (b.account != null && b.account !== '' && isNaN(Number(b.account))) errors.push('account must be a number');
  if (b.account && !db.prepare('SELECT id FROM accounts WHERE id = ?').get(Number(b.account))) errors.push('account not found');
  if (b.budget != null && b.budget !== '' && isNaN(Number(b.budget))) errors.push('budget must be a number');
  if (b.budget && !db.prepare('SELECT id FROM budgets WHERE id = ?').get(Number(b.budget))) errors.push('budget not found');
  if (b.amount === undefined || b.amount === null || String(b.amount).trim() === '') errors.push('amount is required');
  if (b.amount != null && b.amount !== '' && isNaN(Number(b.amount))) errors.push('amount must be a number');
  if (b.type && !["Income", "Expense"].includes(b.type)) errors.push('type must be one of: Income, Expense');
  if (b.date === undefined || b.date === null || String(b.date).trim() === '') errors.push('date is required');
  if (b.date && !/^\d{4}-\d{2}-\d{2}$/.test(b.date)) errors.push('date must be a date (YYYY-MM-DD)');
  return errors;
}

route('GET', '/api/transactions', (req, res, query) => {
  const s = '%' + (query.get('q') || '') + '%';
  send(res, 200, db.prepare('SELECT * FROM transactions WHERE account LIKE ? ORDER BY id DESC').all(s));
});

route('GET', '/api/transactions/:id', (req, res, query, id) => {
  const row = db.prepare('SELECT * FROM transactions WHERE id = ?').get(id);
  row ? send(res, 200, row) : send(res, 404, { error: 'Transaction not found' });
});

route('POST', '/api/transactions', async (req, res) => {
  const b = await readBody(req);
  const errors = validateTransaction(b);
  if (errors.length) return send(res, 400, { errors });
  const r = db.prepare('INSERT INTO transactions (account, budget, amount, type, date) VALUES (?, ?, ?, ?, ?)').run(num(b.account), num(b.budget), num(b.amount), str(b.type), str(b.date));
  send(res, 201, db.prepare('SELECT * FROM transactions WHERE id = ?').get(r.lastInsertRowid));
});

route('PUT', '/api/transactions/:id', async (req, res, query, id) => {
  if (!db.prepare('SELECT id FROM transactions WHERE id = ?').get(id)) return send(res, 404, { error: 'Transaction not found' });
  const b = await readBody(req);
  const errors = validateTransaction(b);
  if (errors.length) return send(res, 400, { errors });
  db.prepare('UPDATE transactions SET account = ?, budget = ?, amount = ?, type = ?, date = ? WHERE id = ?').run(num(b.account), num(b.budget), num(b.amount), str(b.type), str(b.date), id);
  send(res, 200, db.prepare('SELECT * FROM transactions WHERE id = ?').get(id));
});

route('DELETE', '/api/transactions/:id', (req, res, query, id) => {
  const r = db.prepare('DELETE FROM transactions WHERE id = ?').run(id);
  r.changes ? send(res, 200, { deleted: id }) : send(res, 404, { error: 'Transaction not found' });
});

// ---------- Dashboard ----------
route('GET', '/api/stats', (req, res) => {
  const out = { counts: {}, totals: {}, groups: {} };
  out.counts.accounts = db.prepare('SELECT COUNT(*) AS n FROM accounts').get().n;
  out.groups['Accounts by type'] = db.prepare('SELECT type AS label, COUNT(*) AS n FROM accounts GROUP BY type').all();
  out.totals['Accounts · balance'] = db.prepare('SELECT COALESCE(SUM(balance), 0) AS s FROM accounts').get().s;
  out.counts.budgets = db.prepare('SELECT COUNT(*) AS n FROM budgets').get().n;
  out.totals['Budgets · monthly_limit'] = db.prepare('SELECT COALESCE(SUM(monthly_limit), 0) AS s FROM budgets').get().s;
  out.counts.transactions = db.prepare('SELECT COUNT(*) AS n FROM transactions').get().n;
  out.totals['Transactions · amount'] = db.prepare('SELECT COALESCE(SUM(amount), 0) AS s FROM transactions').get().s;
  out.groups['Transactions by type'] = db.prepare('SELECT type AS label, COUNT(*) AS n FROM transactions GROUP BY type').all();
  send(res, 200, out);
});

// ---------- HTTP server ----------
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml' };

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname.startsWith('/api/')) {
    for (const r of routes) {
      const m = url.pathname.match(r.re);
      if (m && r.method === req.method) {
        if (!r.open && !currentUser(req)) return send(res, 401, { error: 'Please log in' });
        try { return await r.handler(req, res, url.searchParams, m[1] ? Number(m[1]) : undefined); }
        catch (err) { return send(res, 500, { error: err.message }); }
      }
    }
    return send(res, 404, { error: 'Not found' });
  }
  const file = path.join(PUBLIC, url.pathname === '/' ? 'index.html' : url.pathname);
  if (!file.startsWith(PUBLIC) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    res.writeHead(404); return res.end('Not found');
  }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});

if (require.main === module) server.listen(PORT, () => console.log('Expense & Budget Manager running on http://localhost:' + PORT));
module.exports = server;
