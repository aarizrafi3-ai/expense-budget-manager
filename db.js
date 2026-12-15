// Expense & Budget Manager — database layer
// Copyright (c) 2026 Aariz Rafi. All rights reserved.
const path = require('node:path');
const crypto = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');

const db = new DatabaseSync(process.env.DB_FILE || path.join(__dirname, 'data.db'));
db.exec('PRAGMA foreign_keys = ON');
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS accounts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    type TEXT,
    balance REAL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS budgets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    category TEXT NOT NULL,
    monthly_limit REAL NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS transactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    account INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
    budget INTEGER REFERENCES budgets(id) ON DELETE CASCADE,
    amount REAL NOT NULL,
    type TEXT,
    date TEXT NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );
`);

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  return salt + ':' + crypto.scryptSync(password, salt, 64).toString('hex');
}

function verifyPassword(password, stored) {
  const [salt, key] = stored.split(':');
  const test = crypto.scryptSync(password, salt, 64);
  return crypto.timingSafeEqual(Buffer.from(key, 'hex'), test);
}

// Demo data on first run (demo login: demo@example.com / demo1234)
if (!db.prepare('SELECT COUNT(*) AS n FROM users').get().n) {
  db.prepare('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)')
    .run('Demo User', 'demo@example.com', hashPassword('demo1234'));
  const insAccount = db.prepare('INSERT INTO accounts (name, type, balance) VALUES (?, ?, ?)');
  insAccount.run("Ali Khan", "Cash", 12);
  insAccount.run("Sara Ahmed", "Bank", 45);
  insAccount.run("Usman Tariq", "Wallet", 7);
  const insBudget = db.prepare('INSERT INTO budgets (category, monthly_limit) VALUES (?, ?)');
  insBudget.run("Category 1", 12);
  insBudget.run("Category 2", 45);
  insBudget.run("Category 3", 7);
  const insTransaction = db.prepare('INSERT INTO transactions (account, budget, amount, type, date) VALUES (?, ?, ?, ?, ?)');
  insTransaction.run(1, 1, 12, "Income", "2026-01-10");
  insTransaction.run(2, 2, 45, "Expense", "2026-02-11");
  insTransaction.run(3, 3, 7, "Income", "2026-03-12");
}

module.exports = { db, hashPassword, verifyPassword };
