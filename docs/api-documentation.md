# ServiceDesk — REST API Documentation

All API endpoints are prefixed with `/api` and return JSON:
- **Success:** `{ "success": true, "message": "...", "data": ... }`
- **Error:** `{ "success": false, "message": "..." }`

## Authentication
Session-based authentication using `servicedesk.sid` cookie.
- `POST /api/auth/register` (Public — creates `employee`)
- `POST /api/auth/login` (Public — sets session cookie)
- `POST /api/auth/logout` (Authenticated)
- `GET /api/auth/me` (Authenticated)

## Employees
- `GET /api/employees/me`
- `PUT /api/employees/me`

## Departments & Categories
- `GET /api/departments`, `GET /api/departments/:id`
- `POST /api/departments`, `PUT /api/departments/:id` (Admin)
- `GET /api/categories`, `GET /api/departments/:departmentId/categories`
- `POST /api/categories`, `PUT /api/categories/:id` (Admin)

## Service Requests
- `POST /api/requests` (Employee/Admin, supports multipart `attachments`)
- `GET /api/requests` (Scoped by role, supports `q`, `status`, `priority`, `sort`, `page`, `limit`)
- `GET /api/requests/:id`, `PUT /api/requests/:id`
- `PATCH /api/requests/:id/status`
- `PATCH /api/requests/:id/assign` (Manager/Admin)
- `PATCH /api/requests/:id/priority` (Agent/Manager/Admin)
- `PATCH /api/requests/:id/escalate` (Manager/Admin)
- `PATCH /api/requests/:id/reopen` (Employee/Admin)

## Comments, Attachments, SLA & Notifications
- `GET /api/requests/:id/comments`, `POST /api/requests/:id/comments`
- `POST /api/requests/:id/attachments`, `GET /api/attachments/:id`
- `GET /api/sla/policies`, `GET /api/requests/:id/sla`
- `GET /api/notifications`, `PATCH /api/notifications/:id/read`, `PATCH /api/notifications/read-all`

## Dashboards & Reports
- `GET /api/dashboard/employee`, `/api/dashboard/agent`, `/api/dashboard/manager`, `/api/dashboard/admin`
- `GET /api/reports/requests`, `/api/reports/sla`, `/api/reports/agents`, `/api/reports/feedback` (Manager/Admin)
