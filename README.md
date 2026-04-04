# Finance Dashboard Backend

## API Documentation
Open `docs/index.html` in your browser to view the full interactive API docs.

A production-ready REST API backend for a finance dashboard system, featuring role-based access control, financial record management, and summary analytics.

---

## Table of Contents

- [Tech Stack](#tech-stack)
- [Setup](#setup)
- [Architecture](#architecture)
- [Role-Based Access Control](#role-based-access-control)
- [API Reference](#api-reference)
- [Design Decisions & Assumptions](#design-decisions--assumptions)

---

## Tech Stack

| Layer       | Choice              | Reason                                                    |
|-------------|---------------------|-----------------------------------------------------------|
| Runtime     | Node.js + Express   | Lightweight, fast to iterate, wide ecosystem              |
| Database    | SQLite (sql.js)         | Pure JavaScript SQLite — zero native compilation, works on Windows/Mac/Linux without build tools |
| Auth        | JWT (jsonwebtoken)  | Stateless, easy to test, suitable for dashboard APIs      |
| Validation  | Zod                 | Schema-first, excellent TypeScript-style inference in JS  |
| Password    | bcryptjs            | Industry standard for hashing                             |
| Rate Limit  | express-rate-limit  | Prevents brute-force attacks out of the box               |
| Testing     | Jest + Supertest    | Full integration test coverage                            |

---

## Setup

### Prerequisites
- Node.js 18+
- npm 9+

### 1. Install dependencies
```bash
npm install
```

### 2. Seed the database (creates default users + 60 sample records)
```bash
npm run seed
```

Default users created by seed:

| Email                  | Password      | Role     |
|------------------------|---------------|----------|
| admin@example.com      | Password123!  | admin    |
| analyst@example.com    | Password123!  | analyst  |
| viewer@example.com     | Password123!  | viewer   |

### 3. Start the server
```bash
# Development (with auto-reload)
npm run dev

# Production
npm start
```

Server runs on `http://localhost:3000`

### 4. Run tests
```bash
npm test
```

---

## Architecture

```
src/
├── app.js                  # Express app setup, middleware, route wiring
├── server.js               # HTTP server entry point
├── controllers/
│   ├── auth.controller.js      # Login, /me
│   ├── users.controller.js     # CRUD for users
│   ├── records.controller.js   # CRUD for financial records
│   └── dashboard.controller.js # Analytics & summary endpoints
├── middleware/
│   ├── auth.js                 # JWT verification + requireRole() factory
│   └── validate.js             # Zod schemas + validate() middleware factory
├── models/
│   ├── database.js             # SQLite connection, schema initialization
│   ├── user.model.js           # User queries
│   └── record.model.js         # Record queries + analytics queries
├── routes/
│   ├── auth.routes.js
│   ├── users.routes.js
│   ├── records.routes.js
│   └── dashboard.routes.js
└── utils/
    └── seed.js                 # Database seeder
tests/
└── api.test.js             # Full integration test suite
```

**Key design principle:** Controllers handle HTTP concerns (req/res), models handle data access, middleware handles cross-cutting concerns (auth, validation). No business logic leaks into routes.

---

## Role-Based Access Control

Roles follow a strict hierarchy: `admin > analyst > viewer`

The `requireRole('analyst')` middleware grants access to `analyst` **and** `admin` (any role at or above the specified level).

| Action                        | Viewer | Analyst | Admin |
|-------------------------------|--------|---------|-------|
| Login / view own profile      | ✅     | ✅      | ✅    |
| View financial records        | ✅     | ✅      | ✅    |
| View dashboard summary        | ✅     | ✅      | ✅    |
| View recent activity          | ✅     | ✅      | ✅    |
| Create / update records       | ❌     | ✅      | ✅    |
| Delete records (soft)         | ❌     | ❌      | ✅    |
| View category breakdown       | ❌     | ✅      | ✅    |
| View monthly/weekly trends    | ❌     | ✅      | ✅    |
| Manage users (CRUD)           | ❌     | ❌      | ✅    |

---

## API Reference

All endpoints except `/api/auth/login` require:
```
Authorization: Bearer <token>
```

---

### Auth

#### `POST /api/auth/login`
```json
// Request
{ "email": "admin@example.com", "password": "Password123!" }

// Response 200
{
  "token": "eyJ...",
  "user": { "id": "...", "name": "Alice Admin", "email": "...", "role": "admin" }
}
```

#### `GET /api/auth/me`
Returns the currently authenticated user.

---

### Financial Records

#### `GET /api/records`
List records with optional filters.

Query params: `type`, `category`, `startDate` (YYYY-MM-DD), `endDate`, `page`, `limit`

```json
// Response 200
{
  "records": [{ "id": "...", "amount": 1500, "type": "income", "category": "Salary", "date": "2024-06-01", "notes": null, "created_by_name": "Bob Analyst" }],
  "total": 42,
  "page": 1,
  "limit": 20,
  "pages": 3
}
```

#### `GET /api/records/:id`
Get a single record by ID.

#### `POST /api/records` _(analyst, admin)_
```json
// Request
{ "amount": 2500.00, "type": "income", "category": "Freelance", "date": "2024-07-15", "notes": "Web project" }

// Response 201
{ "record": { ... } }
```

#### `PATCH /api/records/:id` _(analyst, admin)_
Partial update — provide only the fields you want to change.

#### `DELETE /api/records/:id` _(admin only)_
Soft delete — record is flagged `deleted_at` and excluded from all queries. Returns `200`.

---

### Dashboard

#### `GET /api/dashboard/overview`
All-in-one endpoint for dashboard initial load. Returns summary, category breakdown, monthly trends (current year), and 5 recent records.

Query params: `startDate`, `endDate`

```json
{
  "summary": {
    "total_income": 45000,
    "total_expenses": 32000,
    "net_balance": 13000,
    "total_records": 60
  },
  "category_breakdown": [...],
  "monthly_trends": [...],
  "recent_activity": [...]
}
```

#### `GET /api/dashboard/summary`
Totals only. Supports `startDate` / `endDate` filters.

#### `GET /api/dashboard/recent`
Most recent activity. Optional `?limit=10` (max 50).

#### `GET /api/dashboard/categories` _(analyst, admin)_
Category-wise totals grouped by type.

Query params: `type`, `startDate`, `endDate`

```json
{
  "breakdown": {
    "income":  [{ "category": "Salary", "total": 36000, "count": 12 }],
    "expense": [{ "category": "Rent", "total": 18000, "count": 6 }]
  }
}
```

#### `GET /api/dashboard/trends/monthly` _(analyst, admin)_
Monthly income/expense/net for a given year. Query param: `year` (default: current year).

```json
{
  "trends": [
    { "month": "2024-01", "income": 3000, "expenses": 2200, "net": 800 },
    ...
  ]
}
```

#### `GET /api/dashboard/trends/weekly` _(analyst, admin)_
Last 12 weeks of weekly income/expense/net.

---

### User Management _(admin only)_

#### `GET /api/users`
List all users. Query params: `status`, `role`, `page`, `limit`

#### `GET /api/users/:id`
Get a single user.

#### `POST /api/users`
```json
{ "name": "Dana", "email": "dana@co.com", "password": "SecurePass1!", "role": "analyst" }
```

#### `PATCH /api/users/:id`
Update `name`, `role`, or `status`. Admins cannot deactivate or delete themselves.

#### `DELETE /api/users/:id`
Hard delete. Admins cannot delete their own account.

---

## Design Decisions & Assumptions

### Soft Delete for Records
Financial records use soft delete (`deleted_at` timestamp) rather than hard delete. This preserves audit history and allows potential recovery. Users are hard-deleted since they are system accounts, not financial data.

### Role Hierarchy vs. Explicit Permissions
I chose a simple ordered hierarchy (`viewer < analyst < admin`) over a permission table. This avoids over-engineering for the given scope and keeps the `requireRole()` middleware simple and readable. A permission table would make sense if roles needed non-hierarchical access (e.g., analyst can delete but not manage users).

### sql.js over better-sqlite3
`sql.js` is a pure JavaScript WebAssembly port of SQLite — it requires **no C++ compilation or Visual Studio** and works identically on Windows, Mac, and Linux with just `npm install`. `better-sqlite3` (the original choice) needs native binaries compiled via node-gyp, which fails on Windows without Visual Studio Build Tools installed. The model layer abstracts all DB access, so swapping to PostgreSQL later only requires changing `database.js`.

### JWT with 24h Expiry, No Refresh Tokens
Refresh tokens add complexity. For a dashboard assessment, a 24h token lifetime is a reasonable trade-off. A production system would add refresh tokens and a token blacklist.

### Pagination Default: 20 records, max 100
Prevents large result sets from overwhelming clients. Consistent across both `/records` and `/users`.

### Zod for Validation
Zod schemas serve as both runtime validators and living documentation of what each endpoint accepts. Errors are returned as structured `{ field, message }` arrays for easy frontend consumption.

### No `.env` file committed
The `JWT_SECRET` and `DB_PATH` default to development values in code. A real deployment would supply these via environment variables.

### `amount` must be positive
Income and expense direction is captured by the `type` field, so negative amounts would be ambiguous. This is enforced at both the DB constraint and the Zod schema level.
