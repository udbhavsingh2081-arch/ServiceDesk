const cron = require('node-cron');
const slaService = require('../services/slaService');
const escalationService = require('../services/escalationService');
const { notifyDepartmentManager } = require('../services/notificationService');
const { logActivity } = require('../services/activityLogService');
const { Notification } = require('../models');

let jobTask = null;
let isRunning = false;

async function runSlaCheckCycle() {
  if (isRunning) return;
  isRunning = true;
  try {
    const breachedList = await slaService.detectBreaches();
    for (const item of breachedList) {
      const { request, responseSlaStatus, resolutionSlaStatus } = item;

      const reason =
        resolutionSlaStatus === 'BREACHED'
          ? 'Resolution SLA breached'
          : 'First-response SLA breached';

      // Auto-escalate (duplicate-safe inside escalationService)
      const result = await escalationService.escalateRequest({
        requestId: request.id,
        escalatedBy: null,
        reason,
        isAuto: true,
      });

      if (!result.skipped) {
        const existingNotif = await Notification.findOne({
          where: {
            requestId: request.id,
            notificationType: 'SLA_BREACH',
            title: `SLA Breached: ${request.ticketNumber}`,
          },
        });
        if (!existingNotif) {
          await notifyDepartmentManager(request.departmentId, {
            requestId: request.id,
            title: `SLA Breached: ${request.ticketNumber}`,
            message: `${request.ticketNumber} breached SLA (${reason}).`,
            notificationType: 'SLA_BREACH',
          });
          await logActivity({
            userId: null,
            action: 'SLA_BREACH_DETECTED',
            entityType: 'ServiceRequest',
            entityId: request.id,
            description: `${request.ticketNumber}: ${reason} (Response: ${responseSlaStatus}, Resolution: ${resolutionSlaStatus})`,
          });
        }
      }
    }
  } catch (err) {
    console.error('[SlaMonitorJob] Error during SLA check:', err.message);
  } finally {
    isRunning = false;
  }
}

function startSlaMonitorJob() {
  if (jobTask) return jobTask;
  // Run every minute
  jobTask = cron.schedule(
    '* * * * *',
    () => {
      runSlaCheckCycle();
    },
    {
      timezone: process.env.APP_TIMEZONE || 'Asia/Kolkata',
    }
  );
  return jobTask;
}

module.exports = {
  startSlaMonitorJob,
  runSlaCheckCycle,
};
