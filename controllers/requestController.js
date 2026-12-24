const path = require('path');
const fs = require('fs');
const { Op } = require('sequelize');
const {
  ServiceRequest,
  Department,
  Category,
  User,
  Comment,
  Attachment,
  RequestHistory,
  Escalation,
  Feedback,
} = require('../models');
const requestService = require('../services/requestService');
const assignmentService = require('../services/assignmentService');
const escalationService = require('../services/escalationService');
const slaService = require('../services/slaService');
const { canAccessRequest, forbid } = require('../middleware/roles');
const { uploadDir } = require('../middleware/upload');

async function listRequests(req, res, next) {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = 12;
    const offset = (page - 1) * limit;

    const where = {};
    if (req.user.role === 'employee') {
      where.employeeId = req.user.id;
    } else if (req.user.role === 'manager') {
      where.departmentId = req.user.departmentId;
    } else if (req.user.role === 'agent') {
      where.departmentId = req.user.departmentId;
      where[Op.or] = [{ assignedAgentId: req.user.id }, { assignedAgentId: null }];
    }

    const { q, status, priority, departmentId, sort } = req.query;
    if (q && q.trim()) {
      const term = `%${q.trim()}%`;
      where[Op.and] = [
        ...(where[Op.and] || []),
        {
          [Op.or]: [
            { ticketNumber: { [Op.like]: term } },
            { subject: { [Op.like]: term } },
          ],
        },
      ];
    }
    if (status) where.status = status;
    if (priority) where.priority = priority;
    if (departmentId && req.user.role === 'admin') where.departmentId = departmentId;

    const orderDir = sort === 'oldest' ? 'ASC' : 'DESC';

    const [{ count, rows }, departments] = await Promise.all([
      ServiceRequest.findAndCountAll({
        where,
        include: [
          { model: Department, as: 'department', attributes: ['id', 'name'] },
          { model: Category, as: 'category', attributes: ['id', 'name'] },
          { model: User, as: 'employee', attributes: ['id', 'name'] },
          { model: User, as: 'assignedAgent', attributes: ['id', 'name'] },
        ],
        order: [['createdAt', orderDir]],
        limit,
        offset,
      }),
      Department.findAll({ where: { isActive: true }, order: [['name', 'ASC']] }),
    ]);

    return res.render('requests/index', {
      title: 'Service Requests',
      requests: rows,
      departments,
      filters: { q: q || '', status: status || '', priority: priority || '', departmentId: departmentId || '', sort: sort || 'newest' },
      pagination: {
        page,
        totalPages: Math.max(1, Math.ceil(count / limit)),
        totalItems: count,
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function showCreateForm(req, res, next) {
  try {
    const [departments, categories] = await Promise.all([
      Department.findAll({ where: { isActive: true }, order: [['name', 'ASC']] }),
      Category.findAll({ where: { isActive: true }, order: [['name', 'ASC']] }),
    ]);
    return res.render('requests/new', {
      title: 'New Service Request',
      departments,
      categories,
    });
  } catch (err) {
    return next(err);
  }
}

async function createRequest(req, res, next) {
  try {
    const { departmentId, categoryId, subject, description, priority } = req.body;
    const created = await requestService.createRequest({
      employeeId: req.user.id,
      departmentId: Number(departmentId),
      categoryId: Number(categoryId),
      subject,
      description,
      priority,
      files: req.files || [],
      ipAddress: req.ip,
    });

    req.flash('success', `Request ${created.ticketNumber} created successfully.`);
    return res.redirect(`/requests/${created.id}`);
  } catch (err) {
    return next(err);
  }
}

async function showRequestDetail(req, res, next) {
  try {
    const request = await ServiceRequest.findByPk(req.params.id, {
      include: [
        { model: Department, as: 'department' },
        { model: Category, as: 'category' },
        { model: User, as: 'employee', attributes: ['id', 'name', 'email', 'employeeCode', 'designation'] },
        { model: User, as: 'assignedAgent', attributes: ['id', 'name', 'email'] },
        { model: Attachment, as: 'attachments' },
        { model: Feedback, as: 'feedback' },
        {
          model: RequestHistory,
          as: 'history',
          include: [{ model: User, as: 'actor', attributes: ['id', 'name', 'role'] }],
        },
        {
          model: Escalation,
          as: 'escalations',
          include: [{ model: User, as: 'actor', attributes: ['id', 'name'] }],
        },
      ],
      order: [
        [{ model: RequestHistory, as: 'history' }, 'createdAt', 'DESC'],
        [{ model: Escalation, as: 'escalations' }, 'createdAt', 'DESC'],
      ],
    });

    if (!request) {
      return res.status(404).render('errors/404', { title: 'Not Found', message: 'Service request not found.' });
    }

    if (!canAccessRequest(req.user, request)) {
      return forbid(req, res);
    }

    const commentWhere = { requestId: request.id };
    if (req.user.role === 'employee') {
      commentWhere.isInternal = false;
    }

    const [comments, deptAgents] = await Promise.all([
      Comment.findAll({
        where: commentWhere,
        include: [{ model: User, as: 'author', attributes: ['id', 'name', 'role'] }],
        order: [['createdAt', 'ASC']],
      }),
      ['manager', 'admin'].includes(req.user.role)
        ? User.findAll({
            where: { departmentId: request.departmentId, role: 'agent', isActive: true },
            attributes: ['id', 'name', 'email'],
            order: [['name', 'ASC']],
          })
        : Promise.resolve([]),
    ]);

    const slaRemaining = slaService.calculateRemainingTime(request.resolutionDeadline);
    const validNextStatuses = requestService.VALID_TRANSITIONS[request.status] || [];

    return res.render('requests/show', {
      title: request.ticketNumber,
      request,
      comments,
      deptAgents,
      slaRemaining,
      validNextStatuses,
    });
  } catch (err) {
    return next(err);
  }
}

async function assignAgent(req, res, next) {
  try {
    const request = await ServiceRequest.findByPk(req.params.id);
    if (!request) {
      req.flash('error', 'Request not found.');
      return res.redirect('/requests');
    }
    if (!canAccessRequest(req.user, request)) return forbid(req, res);

    // Agent can self-claim an unassigned ticket in their department
    const targetAgentId = req.user.role === 'agent' ? req.user.id : Number(req.body.agentId);
    await assignmentService.assignRequest({
      requestId: request.id,
      agentId: targetAgentId,
      actorId: req.user.id,
      reason: req.body.reason || null,
      ipAddress: req.ip,
    });

    req.flash('success', 'Agent assigned successfully.');
    return res.redirect(`/requests/${request.id}`);
  } catch (err) {
    req.flash('error', err.message);
    return res.redirect(`/requests/${req.params.id}`);
  }
}

async function updateStatus(req, res, next) {
  try {
    const request = await ServiceRequest.findByPk(req.params.id);
    if (!request) {
      req.flash('error', 'Request not found.');
      return res.redirect('/requests');
    }
    if (!canAccessRequest(req.user, request)) return forbid(req, res);

    const { status, resolutionNotes, reason } = req.body;
    // Employee can only CLOSE (accept), REOPEN, or CANCEL their own request
    if (req.user.role === 'employee' && !['CLOSED', 'REOPENED', 'CANCELLED'].includes(status)) {
      return forbid(req, res, 'Employees can only close, reopen, or cancel their own request.');
    }

    await requestService.transitionStatus({
      requestId: request.id,
      actor: req.user,
      newStatus: status,
      resolutionNotes,
      reason,
      ipAddress: req.ip,
    });

    req.flash('success', `Status updated to ${status}.`);
    return res.redirect(`/requests/${request.id}`);
  } catch (err) {
    req.flash('error', err.message);
    return res.redirect(`/requests/${req.params.id}`);
  }
}

async function updatePriority(req, res, next) {
  try {
    const request = await ServiceRequest.findByPk(req.params.id);
    if (!request) {
      req.flash('error', 'Request not found.');
      return res.redirect('/requests');
    }
    if (!canAccessRequest(req.user, request)) return forbid(req, res);

    await requestService.changePriority({
      requestId: request.id,
      actor: req.user,
      newPriority: req.body.priority,
      reason: req.body.reason,
      ipAddress: req.ip,
    });

    req.flash('success', 'Priority updated.');
    return res.redirect(`/requests/${request.id}`);
  } catch (err) {
    req.flash('error', err.message);
    return res.redirect(`/requests/${req.params.id}`);
  }
}

async function escalate(req, res, next) {
  try {
    const request = await ServiceRequest.findByPk(req.params.id);
    if (!request) {
      req.flash('error', 'Request not found.');
      return res.redirect('/requests');
    }
    if (!canAccessRequest(req.user, request)) return forbid(req, res);

    await escalationService.escalateRequest({
      requestId: request.id,
      escalatedBy: req.user.id,
      reason: req.body.reason,
      newPriority: req.body.newPriority || null,
      ipAddress: req.ip,
    });

    req.flash('success', 'Request escalated successfully.');
    return res.redirect(`/requests/${request.id}`);
  } catch (err) {
    req.flash('error', err.message);
    return res.redirect(`/requests/${req.params.id}`);
  }
}

async function addComment(req, res, next) {
  try {
    const request = await ServiceRequest.findByPk(req.params.id);
    if (!request) {
      req.flash('error', 'Request not found.');
      return res.redirect('/requests');
    }
    if (!canAccessRequest(req.user, request)) return forbid(req, res);

    const isInternal = req.body.isInternal === true || req.body.isInternal === 'true' || req.body.isInternal === 'on' || req.body.isInternal === '1';

    await requestService.addComment({
      requestId: request.id,
      actor: req.user,
      message: req.body.message,
      isInternal,
      ipAddress: req.ip,
    });

    req.flash('success', 'Comment posted.');
    return res.redirect(`/requests/${request.id}`);
  } catch (err) {
    req.flash('error', err.message);
    return res.redirect(`/requests/${req.params.id}`);
  }
}

async function submitFeedback(req, res, next) {
  try {
    await requestService.submitFeedback({
      requestId: req.params.id,
      employeeId: req.user.id,
      rating: Number(req.body.rating),
      comments: req.body.comments,
      ipAddress: req.ip,
    });
    req.flash('success', 'Thank you for your feedback!');
    return res.redirect(`/requests/${req.params.id}`);
  } catch (err) {
    req.flash('error', err.message);
    return res.redirect(`/requests/${req.params.id}`);
  }
}

async function downloadAttachment(req, res, next) {
  try {
    const attachment = await Attachment.findByPk(req.params.attachmentId, {
      include: [{ model: ServiceRequest, as: 'request' }],
    });

    if (!attachment || !attachment.request) {
      return res.status(404).render('errors/404', { title: 'Not Found', message: 'Attachment not found.' });
    }

    if (!canAccessRequest(req.user, attachment.request)) {
      return forbid(req, res);
    }

    // Prevent path traversal
    const safeFileName = path.basename(attachment.storedFileName);
    const resolvedPath = path.resolve(uploadDir, safeFileName);
    if (!resolvedPath.startsWith(uploadDir) || !fs.existsSync(resolvedPath)) {
      return res.status(404).render('errors/404', { title: 'Not Found', message: 'File no longer exists on server.' });
    }

    return res.download(resolvedPath, attachment.originalFileName);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listRequests,
  showCreateForm,
  createRequest,
  showRequestDetail,
  assignAgent,
  updateStatus,
  updatePriority,
  escalate,
  addComment,
  submitFeedback,
  downloadAttachment,
};
