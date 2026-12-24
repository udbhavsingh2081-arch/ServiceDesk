# ServiceDesk — Final Presentation & Demo Script

## Slide Outline (16 Slides)
1. **Title:** ServiceDesk — Employee Service Request Management System
2. **Problem Statement:** Lost requests, no SLA tracking, inconsistent assignment, and zero visibility in email/spreadsheet workflows.
3. **Business Use Case:** Centralized IT, HR, and Facilities portal for internal enterprise support.
4. **Stakeholders:** Employees, Support Agents, Department Managers, System Admins, Business Management.
5. **Solution Overview:** Role-based portal with controlled ticket lifecycle, SLA engine, escalations, and live analytics.
6. **Technology Stack:** Node.js, Express.js, EJS, Bootstrap 5, MySQL 8, Sequelize ORM, Docker.
7. **Architecture:** MVC + Service Layer + `node-cron` background SLA monitor + JSON REST APIs.
8. **Database Design:** 12 relational tables with foreign keys, unique constraints, indexes, and Sequelize migrations.
9. **Role-Based Permissions:** Backend-enforced RBAC, department isolation, and internal-note privacy.
10. **Request Workflow:** 8-state controlled lifecycle (`OPEN` -> `ASSIGNED` -> `IN_PROGRESS` <-> `PENDING_EMPLOYEE` -> `RESOLVED` -> `CLOSED` / `REOPENED` / `CANCELLED`).
11. **SLA Engine:** Business-hour deadlines (Mon–Fri 09:00–18:00), pause/resume on `PENDING_EMPLOYEE`, and duplicate-safe auto-escalation.
12. **Dashboards & Analytics:** Live MySQL-backed metrics for all 4 roles.
13. **API Integration:** Consistent JSON REST APIs under `/api/*` with Joi validation.
14. **Testing & Validation:** Automated E2E verification of auth, RBAC, internal-note privacy, workflow, and SLA endpoints.
15. **Challenges & Limitations:** Business-hour timezone math, serverless vs. persistent cron hosting, ephemeral file storage on free PaaS.
16. **Future Improvements:** Outbound SMTP/Slack alerts, S3 attachment storage, auto-assignment by lowest workload, and WebSocket live updates.

---

## End-to-End Live Demo Flow
1. Sign in as **Admin** (`admin@servicedesk.local` / `Password@123`) and inspect Departments, Categories, SLA Policies, and Users.
2. Sign in as **Employee** (`employee@servicedesk.local`), create an IT request with an attachment, and note the generated `SD-2026-NNNNN` ticket and SLA deadline.
3. Sign in as **IT Manager** (`it.manager@servicedesk.local`), view the department queue, and assign the ticket to `it.agent@servicedesk.local`.
4. Sign in as **IT Agent** (`it.agent@servicedesk.local`), add a public reply and an internal note, then mark the ticket `RESOLVED`.
5. Sign in as **Employee**, verify the public reply is visible while the internal note is hidden, and submit a 5-star feedback rating.
6. Sign in as **Admin** / **Manager** to review updated SLA compliance, reports, and audit logs.
