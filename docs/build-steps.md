# ServiceDesk — Simple Step-by-Step Build Guide

This document explains all the steps taken to build **ServiceDesk** in simple, easy-to-follow language.

---

## Step 1: Project Setup
1. Created the project folder at `C:\Users\utbha\OneDrive\Desktop\ServiceDesk`.
2. Initialized Git (`git init`) and Node.js (`npm init -y`).
3. Installed backend, database, security, and UI packages:
   - **Web & Views:** `express`, `ejs`, `ejs-mate`, `method-override`, `connect-flash`
   - **Database:** `mysql2`, `sequelize`, `sequelize-cli`, `connect-session-sequelize`
   - **Security & Validation:** `bcryptjs`, `express-session`, `joi`, `helmet`, `express-rate-limit`, `csrf-sync`, `multer`, `dotenv`
   - **Background Jobs:** `node-cron`
4. Created the MVC + Service Layer folder structure (`config/`, `models/`, `migrations/`, `seeders/`, `services/`, `controllers/`, `routes/`, `middleware/`, `validators/`, `views/`, `public/`, `jobs/`, `docs/`).

---

## Step 2: Database Design & Migrations
1. Configured MySQL connection in `config/config.js` and `config/database.js` (including SSL support for Aiven Cloud MySQL).
2. Created **12 database models** (`models/`) and **12 migrations** (`migrations/`) in order:
   1. `Departments` (IT, HR, Facilities)
   2. `Users` (Employee, Agent, Manager, Admin)
   3. `Categories` (belongs to a Department)
   4. `SLAPolicies` (response & resolution targets per priority)
   5. `ServiceRequests` (tickets like `SD-2026-00001`)
   6. `Comments` (public replies + agent/manager internal notes)
   7. `Attachments` (uploaded files metadata)
   8. `RequestHistory` (tracks every status, priority, and agent change)
   9. `Escalations` (records manual and automatic escalations)
   10. `Notifications` (in-app alerts for users)
   11. `Feedback` (1–5 star rating after resolution)
   12. `ActivityLogs` (audit trail of actions)
3. Created `seeders/20260101000001-initial-data.js` to add default departments, categories, SLA policies, and 8 demo accounts.
4. Created `servicedesk_db` on Aiven MySQL and ran `db:migrate` and `db:seed`.

---

## Step 3: Security, Auth & Validation
1. **Authentication (`controllers/authController.js`):**
   - Public registration creates `employee` accounts only.
   - Passwords are hashed with `bcryptjs`.
   - Sessions are stored in MySQL (`Sessions` table via `connect-session-sequelize`) and regenerated on login.
2. **Authorization (`middleware/roles.js`):**
   - Checked user roles (`employee`, `agent`, `manager`, `admin`), department access, and ticket ownership on the backend.
   - Hid internal notes from employees.
3. **Protection:**
   - Added `helmet` headers, `express-rate-limit` on login/register, CSRF tokens (`csrf-sync`) on forms, Joi input validation (`validators/`), and safe file uploads (`middleware/upload.js`).

---

## Step 4: Core Business Logic (Services & SLA)
1. **Request Service (`services/requestService.js`):** Generates unique `SD-YYYY-NNNNN` ticket numbers inside a transaction, enforces valid status transitions, and saves comments/feedback.
2. **Assignment & Escalation (`services/assignmentService.js`, `services/escalationService.js`):** Lets managers assign department agents (or agents claim unassigned tickets) and escalates overdue/urgent tickets.
3. **SLA Engine (`services/slaService.js`):** Calculates response and resolution deadlines using business hours (Mon–Fri, 09:00–18:00), pauses on `PENDING_EMPLOYEE`, and detects breaches.
4. **Background Job (`jobs/slaMonitorJob.js`):** Runs automatically via `node-cron` (and `/api/cron/sla` on Vercel) to mark breaches and auto-escalate without duplicates.
5. **Reports & Notifications (`services/reportService.js`, `services/notificationService.js`):** Queries real counts, SLA compliance %, average times, and agent workload from MySQL.

---

## Step 5: User Interface (EJS + Bootstrap 5) & REST APIs
1. Built the Bootstrap 5 layout (`views/layouts/main.ejs`), navbar, sidebar, and flash alerts.
2. Built role dashboards (`employee`, `agent`, `manager`, `admin`), request pages (`index`, `new`, `show`), notifications, and admin management pages (users, departments, categories, SLA, reports, audit logs).
3. Built JSON REST APIs under `/api/*` (`routes/api/index.js` and `controllers/api/`).

---

## Step 6: Deployment Setup & Testing Fixes
1. Added `Dockerfile` and `docker-compose.yml` for containerized runs.
2. Added `vercel.json` and Vercel-compatible `/tmp` uploads + MySQL session store.
3. Tested login on `http://localhost:3000`:
   - Fixed Joi email validation (`tlds: { allow: false }`) so `.local` demo emails work.
   - Added `req.session.save()` before redirect so login sessions persist reliably.
