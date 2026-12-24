const {
  sequelize,
  ServiceRequest,
  Department,
  Category,
  User,
  Comment,
  Attachment,
  RequestHistory,
  Feedback,
} = require('../models');
const slaService = require('./slaService');
const { createNotification, notifyDepartmentManager } = require('./notificationService');
const { logActivity } = require('./activityLogService');

const VALID_TRANSITIONS = {
  OPEN: ['ASSIGNED', 'IN_PROGRESS', 'CANCELLED'],
  ASSIGNED: ['IN_PROGRESS', 'PENDING_EMPLOYEE', 'RESOLVED', 'CANCELLED'],
  IN_PROGRESS: ['PENDING_EMPLOYEE', 'RESOLVED', 'CANCELLED'],
  PENDING_EMPLOYEE: ['IN_PROGRESS', 'RESOLVED', 'CANCELLED'],
  RESOLVED: ['CLOSED', 'REOPENED'],
  CLOSED: [],
  REOPENED: ['ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'CANCELLED'],
  CANCELLED: [],
};

function isValidTransition(fromStatus, toStatus) {
  if (fromStatus === toStatus) return true;
  const allowed = VALID_TRANSITIONS[fromStatus] || [];
  return allowed.includes(toStatus);
}

async function generateTicketNumber(transaction) {
  const year = new Date().getFullYear();
  const prefix = `SD-${year}-`;
  const lastReq = await ServiceRequest.findOne({
    where: sequelize.where(sequelize.col('ticketNumber'), 'LIKE', `${prefix}%`),
    order: [['id', 'DESC']],
    transaction,
    lock: transaction.LOCK.UPDATE,
  });

  let nextSeq = 1;
  if (lastReq && lastReq.ticketNumber) {
    const parts = lastReq.ticketNumber.split('-');
    const lastNum = parseInt(parts[2], 10);
    if (!Number.isNaN(lastNum)) nextSeq = lastNum + 1;
  }
  return `${prefix}${String(nextSeq).padStart(5, '0')}`;
}

async function createRequest({ employeeId, departmentId, categoryId, subject, description, priority = 'MEDIUM', files = [], ipAddress = null }) {
  return sequelize.transaction(async (t) => {
    const employee = await User.findByPk(employeeId, { transaction: t });
    if (!employee || !employee.isActive) {
      const err = new Error('Active employee account required');
      err.statusCode = 403;
      throw err;
    }

    const department = await Department.findByPk(departmentId, { transaction: t });
    if (!department || !department.isActive) {
      const err = new Error('Selected department is invalid or inactive');
      err.statusCode = 400;
      throw err;
    }

    const category = await Category.findByPk(categoryId, { transaction: t });
    if (!category || !category.isActive || Number(category.departmentId) !== Number(department.id)) {
      const err = new Error('Selected category is invalid, inactive, or does not belong to the department');
      err.statusCode = 400;
      throw err;
    }

    const now = new Date();
    const policy = await slaService.getApplicablePolicy(priority, department.id, t);
    const responseDeadline = slaService.calculateResponseDeadline(now, policy);
    const resolutionDeadline = slaService.calculateResolutionDeadline(now, policy);
    const ticketNumber = await generateTicketNumber(t);

    const request = await ServiceRequest.create(
      {
        ticketNumber,
        employeeId: employee.id,
        departmentId: department.id,
        categoryId: category.id,
        subject,
        description,
        priority,
        status: 'OPEN',
        slaPolicyId: policy ? policy.id : null,
        responseDeadline,
        resolutionDeadline,
        responseSlaStatus: 'PENDING',
        resolutionSlaStatus: 'ON_TRACK',
      },
      { transaction: t }
    );

    if (files && files.length > 0) {
      await Attachment.bulkCreate(
        files.map((f) => ({
          requestId: request.id,
          uploadedBy: employee.id,
          originalFileName: f.originalname,
          storedFileName: f.filename,
          filePath: f.path,
          mimeType: f.mimetype,
          fileSize: f.size,
        })),
        { transaction: t }
      );
    }

    await RequestHistory.create(
      {
        requestId: request.id,
        changedBy: employee.id,
        oldStatus: null,
        newStatus: 'OPEN',
        oldPriority: null,
        newPriority: priority,
        changeReason: 'Request created',
      },
      { transaction: t }
    );

    await createNotification(
      {
        userId: employee.id,
        requestId: request.id,
        title: `Request Created: ${ticketNumber}`,
        message: `Your request "${subject}" has been logged under ${department.name}.`,
        notificationType: 'REQUEST_CREATED',
      },
      t
    );

    await notifyDepartmentManager(
      department.id,
      {
        requestId: request.id,
        title: `New ${priority} Request: ${ticketNumber}`,
        message: `${employee.name} submitted "${subject}" in ${department.name}.`,
        notificationType: 'NEW_QUEUE_ITEM',
      },
      t
    );

    await logActivity(
      {
        userId: employee.id,
        action: 'CREATE_REQUEST',
        entityType: 'ServiceRequest',
        entityId: request.id,
        description: `Created request ${ticketNumber} (${priority}) in ${department.name}`,
        ipAddress,
      },
      t
    );

    return request;
  });
}

async function transitionStatus({ requestId, actor, newStatus, resolutionNotes = null, reason = null, ipAddress = null }) {
  return sequelize.transaction(async (t) => {
    const request = await ServiceRequest.findByPk(requestId, {
      include: [{ model: slaService.getApplicablePolicy ? require('../models').SLAPolicy : undefined, as: 'slaPolicy' }].filter((x) => x.model),
      transaction: t,
      lock: t.LOCK.UPDATE,
    });

    if (!request) {
      const err = new Error('Service request not found');
      err.statusCode = 404;
      throw err;
    }

    if (!isValidTransition(request.status, newStatus)) {
      const err = new Error(`Invalid status transition from ${request.status} to ${newStatus}`);
      err.statusCode = 400;
      throw err;
    }

    if (request.status === newStatus) {
      return request;
    }

    const oldStatus = request.status;
    const now = new Date();
    const updates = { status: newStatus };

    if (oldStatus === 'PENDING_EMPLOYEE' && newStatus !== 'PENDING_EMPLOYEE') {
      Object.assign(updates, slaService.resumeSlaIfAllowed(request, now));
    }

    if (newStatus === 'PENDING_EMPLOYEE') {
      Object.assign(updates, slaService.pauseSlaIfAllowed(request, request.slaPolicy, now));
    }

    // Track first response when an agent/manager acts on the request
    if (['agent', 'manager', 'admin'].includes(actor.role) && !request.firstResponseAt && ['IN_PROGRESS', 'PENDING_EMPLOYEE', 'RESOLVED'].includes(newStatus)) {
      updates.firstResponseAt = now;
      updates.responseSlaStatus =
        request.responseDeadline && now > new Date(request.responseDeadline) ? 'BREACHED' : 'MET';
    }

    if (newStatus === 'RESOLVED') {
      updates.resolvedAt = now;
      if (resolutionNotes) updates.resolutionNotes = resolutionNotes;
      updates.resolutionSlaStatus =
        request.resolutionDeadline && now > new Date(request.resolutionDeadline) ? 'BREACHED' : 'MET';
    } else if (newStatus === 'CLOSED') {
      updates.closedAt = now;
    } else if (newStatus === 'CANCELLED') {
      updates.responseSlaStatus = 'STOPPED';
      updates.resolutionSlaStatus = 'STOPPED';
    } else if (newStatus === 'REOPENED') {
      updates.resolvedAt = null;
      updates.closedAt = null;
      updates.resolutionSlaStatus =
        request.resolutionDeadline && now > new Date(request.resolutionDeadline) ? 'BREACHED' : 'ON_TRACK';
    }

    await request.update(updates, { transaction: t });

    await RequestHistory.create(
      {
        requestId: request.id,
        changedBy: actor.id,
        oldStatus,
        newStatus,
        changeReason: reason || `Status changed from ${oldStatus} to ${newStatus}`,
      },
      { transaction: t }
    );

    if (Number(actor.id) !== Number(request.employeeId)) {
      await createNotification(
        {
          userId: request.employeeId,
          requestId: request.id,
          title: `Status Updated: ${request.ticketNumber}`,
          message: `Your request ${request.ticketNumber} is now ${newStatus.replace('_', ' ')}.`,
          notificationType: 'STATUS_CHANGE',
        },
        t
      );
    } else if (request.assignedAgentId) {
      await createNotification(
        {
          userId: request.assignedAgentId,
          requestId: request.id,
          title: `Request ${newStatus}: ${request.ticketNumber}`,
          message: `${actor.name} updated ${request.ticketNumber} to ${newStatus}.`,
          notificationType: 'STATUS_CHANGE',
        },
        t
      );
    }

    await logActivity(
      {
        userId: actor.id,
        action: 'UPDATE_REQUEST_STATUS',
        entityType: 'ServiceRequest',
        entityId: request.id,
        description: `${request.ticketNumber} status changed: ${oldStatus} -> ${newStatus}`,
        ipAddress,
      },
      t
    );

    return request;
  });
}

async function changePriority({ requestId, actor, newPriority, reason = null, ipAddress = null }) {
  return sequelize.transaction(async (t) => {
    const request = await ServiceRequest.findByPk(requestId, { transaction: t, lock: t.LOCK.UPDATE });
    if (!request) {
      const err = new Error('Service request not found');
      err.statusCode = 404;
      throw err;
    }

    if (request.priority === newPriority) return request;
    const oldPriority = request.priority;

    await request.update({ priority: newPriority }, { transaction: t });

    await RequestHistory.create(
      {
        requestId: request.id,
        changedBy: actor.id,
        oldPriority,
        newPriority,
        changeReason: reason || `Priority changed from ${oldPriority} to ${newPriority}`,
      },
      { transaction: t }
    );

    await logActivity(
      {
        userId: actor.id,
        action: 'CHANGE_PRIORITY',
        entityType: 'ServiceRequest',
        entityId: request.id,
        description: `${request.ticketNumber} priority changed: ${oldPriority} -> ${newPriority}`,
        ipAddress,
      },
      t
    );

    return request;
  });
}

async function addComment({ requestId, actor, message, isInternal = false, ipAddress = null }) {
  return sequelize.transaction(async (t) => {
    const request = await ServiceRequest.findByPk(requestId, { transaction: t, lock: t.LOCK.UPDATE });
    if (!request) {
      const err = new Error('Service request not found');
      err.statusCode = 404;
      throw err;
    }

    // Employees can NEVER create internal notes
    const internalFlag = actor.role === 'employee' ? false : Boolean(isInternal);

    const comment = await Comment.create(
      {
        requestId: request.id,
        userId: actor.id,
        message,
        isInternal: internalFlag,
      },
      { transaction: t }
    );

    const now = new Date();
    const updates = {};

    // First public support reply counts as firstResponseAt
    if (!internalFlag && ['agent', 'manager', 'admin'].includes(actor.role) && !request.firstResponseAt) {
      updates.firstResponseAt = now;
      updates.responseSlaStatus =
        request.responseDeadline && now > new Date(request.responseDeadline) ? 'BREACHED' : 'MET';
    }

    // Employee reply while PENDING_EMPLOYEE moves back to IN_PROGRESS and resumes SLA
    if (actor.role === 'employee' && request.status === 'PENDING_EMPLOYEE') {
      Object.assign(updates, slaService.resumeSlaIfAllowed(request, now));
      updates.status = 'IN_PROGRESS';
      await RequestHistory.create(
        {
          requestId: request.id,
          changedBy: actor.id,
          oldStatus: 'PENDING_EMPLOYEE',
          newStatus: 'IN_PROGRESS',
          changeReason: 'Employee replied; request resumed',
        },
        { transaction: t }
      );
    }

    if (Object.keys(updates).length > 0) {
      await request.update(updates, { transaction: t });
    }

    if (!internalFlag) {
      if (Number(actor.id) !== Number(request.employeeId)) {
        await createNotification(
          {
            userId: request.employeeId,
            requestId: request.id,
            title: `New Reply: ${request.ticketNumber}`,
            message: `${actor.name} replied to your request ${request.ticketNumber}.`,
            notificationType: 'COMMENT',
          },
          t
        );
      } else if (request.assignedAgentId) {
        await createNotification(
          {
            userId: request.assignedAgentId,
            requestId: request.id,
            title: `Employee Replied: ${request.ticketNumber}`,
            message: `${actor.name} commented on ${request.ticketNumber}.`,
            notificationType: 'COMMENT',
          },
          t
        );
      }
    }

    await logActivity(
      {
        userId: actor.id,
        action: internalFlag ? 'ADD_INTERNAL_NOTE' : 'ADD_COMMENT',
        entityType: 'ServiceRequest',
        entityId: request.id,
        description: `${internalFlag ? 'Internal note' : 'Public comment'} added on ${request.ticketNumber}`,
        ipAddress,
      },
      t
    );

    return comment;
  });
}

async function submitFeedback({ requestId, employeeId, rating, comments = null, ipAddress = null }) {
  return sequelize.transaction(async (t) => {
    const request = await ServiceRequest.findByPk(requestId, { transaction: t });
    if (!request) {
      const err = new Error('Service request not found');
      err.statusCode = 404;
      throw err;
    }
    if (Number(request.employeeId) !== Number(employeeId)) {
      const err = new Error('Only the request creator can submit feedback');
      err.statusCode = 403;
      throw err;
    }
    if (!['RESOLVED', 'CLOSED'].includes(request.status)) {
      const err = new Error('Feedback can only be submitted for resolved or closed requests');
      err.statusCode = 400;
      throw err;
    }

    const existing = await Feedback.findOne({ where: { requestId: request.id }, transaction: t });
    if (existing) {
      const err = new Error('Feedback has already been submitted for this request');
      err.statusCode = 409;
      throw err;
    }

    const feedback = await Feedback.create(
      { requestId: request.id, employeeId, rating, comments },
      { transaction: t }
    );

    await logActivity(
      {
        userId: employeeId,
        action: 'SUBMIT_FEEDBACK',
        entityType: 'ServiceRequest',
        entityId: request.id,
        description: `Feedback (${rating}/5) submitted for ${request.ticketNumber}`,
        ipAddress,
      },
      t
    );

    return feedback;
  });
}

module.exports = {
  VALID_TRANSITIONS,
  isValidTransition,
  createRequest,
  transitionStatus,
  changePriority,
  addComment,
  submitFeedback,
};
