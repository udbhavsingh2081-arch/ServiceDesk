# ServiceDesk — Testing & Validation Report

**Test Runner:** `npm test` ([`tests/e2e.test.js`](../tests/e2e.test.js))  
**Target Environment:** Local Express server (`http://localhost:3000`) connected to Aiven MySQL (`servicedesk_db`)  
**Execution Result:** 8 / 8 Passed (Exit code `0`, Duration `36s`)

| Test ID | Module | Test Scenario | Expected Output | Actual Output | Status |
|---|---|---|---|---|---|
| `TC-01` | Authentication | Unauthenticated `GET /api/requests` | `401 Unauthorized` | `401` | **PASS** |
| `TC-02` | Authentication | Invalid password on `POST /api/auth/login` | `401 Unauthorized` | `401` | **PASS** |
| `TC-03` | Requests & SLA | Employee creates `HIGH` IT request | `201`, `SD-*` ticket, `OPEN`, SLA deadlines | `201`, `SD-*`, `OPEN`, deadlines set | **PASS** |
| `TC-04` | Authorization | Employee calls `PATCH /api/requests/:id/assign` | `403 Forbidden` | `403` | **PASS** |
| `TC-05` | Authorization | HR Manager accesses IT request | `403 Forbidden` | `403` | **PASS** |
| `TC-06` | Assignment | IT Manager assigns IT Agent | `200`, status `ASSIGNED` | `200`, `ASSIGNED` | **PASS** |
| `TC-07` | Comments & Privacy | Agent posts public + internal note; Employee fetches comments | Employee sees only 1 public comment | Employee received 1 comment (`isInternal: false`) | **PASS** |
| `TC-08` | Workflow & Reports | Agent resolves request; Admin checks dashboard & SLA report | `200`, status `RESOLVED`, live metrics | `200`, `RESOLVED`, `totalRequests >= 1` | **PASS** |
