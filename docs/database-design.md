# ServiceDesk — Database Design

## 1. Entity-Relationship Overview

```mermaid
erDiagram
  Departments ||--o{ Users : "has members"
  Departments ||--o{ Categories : "has"
  Departments ||--o{ ServiceRequests : "receives"
  Departments ||--o{ SLAPolicies : "overrides"
  Users ||--o{ ServiceRequests : "submits (employeeId)"
  Users ||--o{ ServiceRequests : "handles (assignedAgentId)"
  Categories ||--o{ ServiceRequests : "categorizes"
  SLAPolicies ||--o{ ServiceRequests : "governs"
  ServiceRequests ||--o{ Comments : "has"
  ServiceRequests ||--o{ Attachments : "has"
  ServiceRequests ||--o{ RequestHistory : "tracks"
  ServiceRequests ||--o{ Escalations : "logs"
  ServiceRequests ||--o{ Notifications : "triggers"
  ServiceRequests ||--o| Feedback : "receives"
  Users ||--o{ ActivityLogs : "records"
```

## 2. Tables & Key Constraints

| Table | Purpose | Key Constraints & Indexes |
|---|---|---|
| `Departments` | IT, HR, Facilities | `name` UNIQUE, `managerId` FK -> `Users.id` (`SET NULL`) |
| `Users` | Employees, Agents, Managers, Admins | `email` UNIQUE, `employeeCode` UNIQUE, `role` ENUM, `departmentId` FK -> `Departments.id` |
| `Categories` | Sub-categories per department | UNIQUE `(departmentId, name)`, `departmentId` FK (`RESTRICT`) |
| `SLAPolicies` | Response/resolution targets | `priority` ENUM, `departmentId` nullable FK (`SET NULL`) |
| `ServiceRequests` | Core tickets (`SD-YYYY-NNNNN`) | `ticketNumber` UNIQUE, FKs to `Users`, `Departments`, `Categories`, `SLAPolicies` |
| `Comments` | Public replies & internal notes | `requestId` FK (`CASCADE`), `isInternal` BOOLEAN |
| `Attachments` | Uploaded file metadata | `storedFileName` UNIQUE, `requestId` FK (`CASCADE`) |
| `RequestHistory` | Audit trail of ticket changes | `requestId` FK (`RESTRICT`), indexed `(requestId, createdAt)` |
| `Escalations` | Manual & auto escalations | `requestId` FK (`RESTRICT`), indexed `(requestId, escalationLevel)` |
| `Notifications` | In-app user alerts | `userId` FK (`CASCADE`), indexed `(userId, isRead, createdAt)` |
| `Feedback` | Post-resolution rating (1–5) | `requestId` UNIQUE FK (`RESTRICT`) |
| `ActivityLogs` | Append-only system audit log | `userId` FK (`SET NULL`), indexed `(entityType, entityId)` |
| `Sessions` | Express session store | Managed by `connect-session-sequelize` |

## 3. Migration Order
1. `20260101000001-create-departments.js`
2. `20260101000002-create-users.js` (also adds `Departments.managerId` FK)
3. `20260101000003-create-categories.js`
4. `20260101000004-create-sla-policies.js`
5. `20260101000005-create-service-requests.js`
6. `20260101000006-create-comments.js`
7. `20260101000007-create-attachments.js`
8. `20260101000008-create-request-history.js`
9. `20260101000009-create-escalations.js`
10. `20260101000010-create-notifications.js`
11. `20260101000011-create-feedback.js`
12. `20260101000012-create-activity-logs.js`
