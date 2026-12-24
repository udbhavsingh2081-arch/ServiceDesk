# ServiceDesk — SLA Policy Specification

## 1. Default Priority Targets
| Priority | First Response Target | Resolution Target | Warning Threshold |
|---|---:|---:|---:|
| `LOW` | 8 business hours (480m) | 3 business days (1620m) | 20% |
| `MEDIUM` | 4 business hours (240m) | 2 business days (1080m) | 20% |
| `HIGH` | 1 business hour (60m) | 8 business hours (480m) | 20% |
| `CRITICAL` | 15 minutes | 4 business hours (240m) | 20% |

## 2. Working Calendar & Timezone
- **Timezone:** Configured via `APP_TIMEZONE` (default `Asia/Kolkata`); timestamps stored in UTC in MySQL.
- **Working Days:** Monday through Friday (weekends skipped).
- **Working Hours:** `09:00` to `18:00` (9 business hours per day).
- **Holidays:** Optional comma-separated `YYYY-MM-DD` dates via `SLA_HOLIDAYS`.

## 3. Pausing & Stopping Rules
- **`PENDING_EMPLOYEE`:** When `pauseOnPendingEmployee` is enabled, the SLA clock pauses and records `slaPausedAt`. When the employee replies, the clock resumes and shifts deadlines forward by the paused duration.
- **`CANCELLED`:** Sets `responseSlaStatus` and `resolutionSlaStatus` to `STOPPED`.
- **Policy Snapshotting:** Editing or creating SLA policies only affects newly created requests; existing request deadlines remain unchanged.

## 4. Automated Breach Detection & Escalation
- `jobs/slaMonitorJob.js` runs every minute via `node-cron`.
- Checks active requests (`OPEN`, `ASSIGNED`, `IN_PROGRESS`, `PENDING_EMPLOYEE`, `REOPENED`).
- Updates SLA state (`ON_TRACK`, `WARNING`, `BREACHED`, `PAUSED`).
- Triggers duplicate-safe auto-escalation (`escalationService.escalateRequest`) and notifies the department manager.
