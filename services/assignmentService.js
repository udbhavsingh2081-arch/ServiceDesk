const { Op } = require('sequelize');
const { sequelize, ServiceRequest, User, RequestHistory } = require('../models');
const { createNotification } = require('./notificationService');
const { logActivity } = require('./activityLogService');

async function assignRequest({ requestId, agentId, actorId, reason = null, ipAddress = null }) {
  return sequelize.transaction(async (t) => {
    const request = await ServiceRequest.findByPk(requestId, { transaction: t, lock: t.LOCK.UPDATE });
    if (!request) {
      const err = new Error('Service request not found');
      err.statusCode = 404;
      throw err;
    }

    if (['RESOLVED', 'CLOSED', 'CANCELLED'].includes(request.status)) {
      const err = new Error('Cannot assign a resolved, closed, or cancelled request');
      err.statusCode = 400;
      throw err;
    }

    const agent = await User.findByPk(agentId, { transaction: t });
    if (!agent || !agent.isActive || agent.role !== 'agent') {
      const err = new Error('Selected user is not an active support agent');
      err.statusCode = 400;
      throw err;
    }

    if (Number(agent.departmentId) !== Number(request.departmentId)) {
      const err = new Error('Agent does not belong to the request department');
      err.statusCode = 400;
      throw err;
    }

    const oldAgentId = request.assignedAgentId;
    const oldStatus = request.status;
    const newStatus = oldStatus === 'OPEN' || oldStatus === 'REOPENED' ? 'ASSIGNED' : oldStatus;

    await request.update(
      {
        assignedAgentId: agent.id,
        status: newStatus,
      },
      { transaction: t }
    );

    await RequestHistory.create(
      {
        requestId: request.id,
        changedBy: actorId,
        oldStatus,
        newStatus,
        oldAssignedAgentId: oldAgentId,
        newAssignedAgentId: agent.id,
        changeReason: reason || (oldAgentId ? `Reassigned to ${agent.name}` : `Assigned to ${agent.name}`),
      },
      { transaction: t }
    );

    await createNotification(
      {
        userId: agent.id,
        requestId: request.id,
        title: `Assigned: ${request.ticketNumber}`,
        message: `You have been assigned request ${request.ticketNumber}: ${request.subject}`,
        notificationType: 'ASSIGNMENT',
      },
      t
    );

    await createNotification(
      {
        userId: request.employeeId,
        requestId: request.id,
        title: `Agent Assigned: ${request.ticketNumber}`,
        message: `Your request ${request.ticketNumber} has been assigned to ${agent.name}.`,
        notificationType: 'ASSIGNMENT',
      },
      t
    );

    await logActivity(
      {
        userId: actorId,
        action: oldAgentId ? 'REASSIGN_REQUEST' : 'ASSIGN_REQUEST',
        entityType: 'ServiceRequest',
        entityId: request.id,
        description: `${request.ticketNumber} assigned to agent ${agent.name}`,
        ipAddress,
      },
      t
    );

    return request;
  });
}

async function autoAssignLowestWorkload(departmentId, transaction = null) {
  const agents = await User.findAll({
    where: { departmentId, role: 'agent', isActive: true },
    ...(transaction ? { transaction } : {}),
  });

  if (!agents.length) return null;

  let bestAgent = null;
  let minCount = Infinity;

  for (const agent of agents) {
    const activeCount = await ServiceRequest.count({
      where: {
        assignedAgentId: agent.id,
        status: { [Op.in]: ['ASSIGNED', 'IN_PROGRESS', 'PENDING_EMPLOYEE', 'REOPENED'] },
      },
      ...(transaction ? { transaction } : {}),
    });
    if (activeCount < minCount) {
      minCount = activeCount;
      bestAgent = agent;
    }
  }

  return bestAgent;
}

module.exports = {
  assignRequest,
  autoAssignLowestWorkload,
};
