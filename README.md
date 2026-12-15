# Expense & Budget Manager

Accounts, budgets and transactions. A full-stack web app built by **Aariz Rafi**.

## Features
- Sign up / log in with hashed passwords (scrypt) and token sessions
- 3 linked data modules with create, read, update, delete and search
- Server-side validation (required fields, numbers, dates, emails, dropdown values, links between records)
- Dashboard with counts, totals and charts
- SQLite database with foreign keys, created automatically with demo data
- Responsive UI

## Tech stack
- **Backend:** Node.js (built-in `http`, `node:sqlite`, `crypto`) — no npm packages
- **Database:** SQLite
- **Frontend:** HTML, CSS, vanilla JavaScript

## Run it
Needs Node.js 22.5 or newer.

```bash
npm start
```

Open http://localhost:3000 and log in with the demo account `demo@example.com` / `demo1234`, or create your own.

## Data model
- **Accounts**: `name` (required), `type` [Cash/Bank/Wallet], `balance`
- **Budgets**: `category` (required), `monthly_limit` (required)
- **Transactions**: `account` (required) → Account, `budget` → Budget, `amount` (required), `type` [Income/Expense], `date` (required)

## API
All routes except auth need the header `Authorization: Bearer <token>`.

| Method | Route | What it does |
|---|---|---|
| POST | `/api/auth/register` | Create account |
| POST | `/api/auth/login` | Log in, returns token |
| POST | `/api/auth/logout` | Log out |
| GET | `/api/auth/me` | Current user |
| GET | `/api/stats` | Dashboard numbers |
| GET | `/api/accounts?q=` | List / search accounts |
| GET | `/api/accounts/:id` | Get one |
| POST | `/api/accounts` | Create |
| PUT | `/api/accounts/:id` | Update |
| DELETE | `/api/accounts/:id` | Delete |
| GET | `/api/budgets?q=` | List / search budgets |
| GET | `/api/budgets/:id` | Get one |
| POST | `/api/budgets` | Create |
| PUT | `/api/budgets/:id` | Update |
| DELETE | `/api/budgets/:id` | Delete |
| GET | `/api/transactions?q=` | List / search transactions |
| GET | `/api/transactions/:id` | Get one |
| POST | `/api/transactions` | Create |
| PUT | `/api/transactions/:id` | Update |
| DELETE | `/api/transactions/:id` | Delete |

## Author
**Aariz Rafi** — © 2026 Aariz Rafi. All rights reserved. See `LICENSE`.
