# ServiceDesk — Technical Architecture

## 1. MVC + Service Layer Pattern
- **Routes (`routes/`):** Map HTTP endpoints to validation, role-based authorization middleware, and controllers.
- **Controllers (`controllers/` & `controllers/api/`):** Handle HTTP input/output (EJS rendering or JSON responses) without embedding complex business logic.
- **Services (`services/`):** Encapsulate transactions, SLA math, ticket number generation, status transitions, escalations, notifications, and reporting queries.
- **Models & Migrations (`models/`, `migrations/`):** Define the MySQL schema, foreign keys, indexes, and Sequelize associations.

## 2. Request Lifecycle
`OPEN` -> `ASSIGNED` -> `IN_PROGRESS` <-> `PENDING_EMPLOYEE` -> `RESOLVED` -> `CLOSED` (or `REOPENED` -> `ASSIGNED`/`IN_PROGRESS`, or `CANCELLED`).
Transitions are enforced in `services/requestService.js` (`VALID_TRANSITIONS`).

## 3. SLA Engine & Background Scheduler
- `services/slaService.js` calculates `responseDeadline` and `resolutionDeadline` using business hours (Mon–Fri, 09:00–18:00 in `APP_TIMEZONE`) and configured holidays (`SLA_HOLIDAYS`).
- `PENDING_EMPLOYEE` pauses SLA countdown; employee reply resumes it and shifts deadlines by the paused duration.
- `jobs/slaMonitorJob.js` runs every minute via `node-cron`, detects breaches, updates SLA statuses, auto-escalates without duplicate records, and notifies department managers.

## 4. Security & Privacy
- Passwords hashed with `bcryptjs` (cost 10).
- Session regenerated on login; destroyed on logout; `httpOnly` + `sameSite: 'lax'` cookies.
- Backend role + department + ownership checks on every route and attachment download.
- Internal notes (`isInternal = true`) are filtered out for `employee` users in both EJS views and `/api/requests/:id/comments`.
