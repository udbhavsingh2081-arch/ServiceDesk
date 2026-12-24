const { sequelize, ServiceRequest, Escalation, RequestHistory } = require('../models');
const { notifyDepartmentManager } = require('./notificationService');
const { logActivity } = require('./activityLogService');

const PRIORITY_LADDER = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];

function getNextPriority(currentPriority) {
  const idx = PRIORITY_LADDER.indexOf(currentPriority);
  if (idx === -1 || idx === PRIORITY_LADDER.length - 1) return currentPriority;
  return PRIORITY_LADDER[idx + 1];
}

async function escalateRequest({ requestId, escalatedBy = null, reason, newPriority = null, ipAddress = null, isAuto = false }) {
  return sequelize.transaction(async (t) => {
    const request = await ServiceRequest.findByPk(requestId, { transaction: t, lock: t.LOCK.UPDATE });
    if (!request) {
      const err = new Error('Service request not found');
      err.statusCode = 404;
      throw err;
    }

    if (['RESOLVED', 'CLOSED', 'CANCELLED'].includes(request.status)) {
      const err = new Error('Cannot escalate a resolved, closed, or cancelled request');
      err.statusCode = 400;
      throw err;
    }

    const nextLevel = (request.escalationLevel || 0) + 1;

    // Prevent duplicate auto-escalation for the same reason/level
    if (isAuto) {
      const existing = await Escalation.findOne({
        where: { requestId: request.id, reason },
        transaction: t,
      });
      if (existing) {
        return { request, escalation: existing, skipped: true };
      }
    }

    const previousPriority = request.priority;
    const targetPriority = newPriority || getNextPriority(previousPriority);

    await request.update(
      {
        isEscalated: true,
        escalationLevel: nextLevel,
        priority: targetPriority,
      },
      { transaction: t }
    );

    const escalation = await Escalation.create(
      {
        requestId: request.id,
        escalatedBy,
        escalationLevel: nextLevel,
        reason,
        previousPriority,
        newPriority: targetPriority,
      },
      { transaction: t }
    );

    await RequestHistory.create(
      {
        requestId: request.id,
        changedBy: escalatedBy,
        oldPriority: previousPriority,
        newPriority: targetPriority,
        changeReason: `Escalated (Level ${nextLevel}): ${reason}`,
      },
      { transaction: t }
    );

    await notifyDepartmentManager(
      request.departmentId,
      {
        requestId: request.id,
        title: `Request Escalated: ${request.ticketNumber}`,
        message: `${request.ticketNumber} escalated to Level ${nextLevel} (${reason}). Priority: ${targetPriority}.`,
        notificationType: 'ESCALATION',
      },
      t
    );

    await logActivity(
      {
        userId: escalatedBy,
        action: isAuto ? 'AUTO_ESCALATE_REQUEST' : 'ESCALATE_REQUEST',
        entityType: 'ServiceRequest',
        entityId: request.id,
        description: `${request.ticketNumber} escalated to Level ${nextLevel}: ${reason}`,
        ipAddress,
      },
      t
    );

    return { request, escalation, skipped: false };
  });
}

module.exports = {
  escalateRequest,
  getNextPriority,
};
