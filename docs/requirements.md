# ServiceDesk — Requirements & Stage 1 Specification

## 1. Project Overview (In Simple Terms)
**ServiceDesk** is an internal web portal where employees submit support requests (IT, HR, Facilities), support agents investigate and resolve them, department managers assign work and monitor deadlines, and administrators manage users, departments, categories, and SLA rules.

Instead of losing requests in emails or spreadsheets, every request gets a unique ticket number (e.g. `SD-2026-00001`), a clear owner, a deadline (SLA), and a full audit history.

## 2. Scope & Non-Scope

### In Scope (Core System)
- **4 User Roles:** Employee, Support Agent, Department Manager, System Admin (enforced on the backend).
- **Request Lifecycle:** Controlled status transitions (`OPEN`, `ASSIGNED`, `IN_PROGRESS`, `PENDING_EMPLOYEE`, `RESOLVED`, `CLOSED`, `REOPENED`, `CANCELLED`).
- **Departments & Categories:** IT, HR, Facilities with department-specific categories.
- **SLA Engine & Background Job:** Business-hour deadline calculation, warning thresholds, automatic breach detection, and escalation records.
- **Communication & Files:** Public comments, agent/manager-only internal notes, and authorized file attachments.
- **Dashboards, Reports & Audit Logs:** Database-driven metrics, notifications, feedback ratings (1–5), and append-only activity logs.
- **REST APIs & Docker:** JSON APIs alongside the EJS web app, plus Docker + Docker Compose for reproducible deployment.

### Out of Scope (Non-Scope for Initial Release)
- Real-time WebSocket chat (standard request comments are used instead).
- Outbound SMTP email/SMS notifications (in-app notifications are used first; email is a future extension).
- Single Sign-On (OAuth/SAML) or multi-tenant organization support.
- Mobile native apps.

## 3. Core Business Rules
1. **Least-Privilege Access:**
   - Public registration always creates an `employee`. Only an `admin` can create `agent`, `manager`, or `admin` accounts.
   - Inactive users (`isActive = false`) cannot log in.
   - Employees see only their own requests and **never** see `isInternal = true` notes.
   - Agents see only requests in their department/assignment scope; Managers see only their own department.
   - HR requests are restricted to authorized HR personnel, the requesting employee, and authorized admins.
2. **Data Integrity:**
   - Categories must belong to the selected department and be active to receive new requests.
   - Departments/categories with existing requests are deactivated (`isActive = false`), never hard-deleted.
   - Historical requests, audit logs (`ActivityLogs`), and `RequestHistory` are never cascade-deleted.
   - Changing an SLA policy does not silently rewrite deadlines on already-created requests.
3. **Workflow & Security:**
   - Statuses can only move along valid transitions.
   - Every meaningful action (create, assign, status/priority change, escalation, breach) is recorded in `RequestHistory` and/or `ActivityLogs`.
   - Passwords are hashed with `bcryptjs`; sessions regenerate on login; forms use CSRF protection; login is rate-limited.

## 4. Success Metrics (All Database-Driven)
1. Total requests created & total resolved
2. Average first-response time & average resolution time
3. SLA compliance percentage & number of overdue requests
4. Requests grouped by department, priority, and status
5. Active agent workload
6. Employee satisfaction rating (average 1–5) & reopened request percentage

## 5. SLA Assumptions (Initial Defaults)
- **Timezone:** Configurable via `APP_TIMEZONE` (default `Asia/Kolkata`); all timestamps stored in UTC in MySQL.
- **Working Calendar:** Monday–Friday, 09:00–18:00 (9 business hours/day), excluding configured holidays.
- **Default Policy Targets (Editable by Admin):**
  - `Low`: 8 business hours response, 3 business days (27 business hours) resolution
  - `Medium`: 4 business hours response, 2 business days (18 business hours) resolution
  - `High`: 1 business hour response, 8 business hours resolution
  - `Critical`: 15 minutes response, 4 business hours resolution
- **Warning Threshold:** 20% of remaining target time before deadline.
- **Pause/Stop Rules:** `PENDING_EMPLOYEE` pauses SLA countdown (configurable); `CANCELLED` stops SLA measurement.
