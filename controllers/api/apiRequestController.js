const path = require('path');
const fs = require('fs');
const { Op } = require('sequelize');
const { ServiceRequest, Department, Category, User, Comment, Attachment } = require('../../models');
const requestService = require('../../services/requestService');
const assignmentService = require('../../services/assignmentService');
const escalationService = require('../../services/escalationService');
const slaService = require('../../services/slaService');
const { canAccessRequest } = require('../../middleware/roles');
const { uploadDir } = require('../../middleware/upload');

async function createRequest(req, res, next) {
  try {
    const created = await requestService.createRequest({
      employeeId: req.user.id,
      departmentId: Number(req.body.departmentId),
      categoryId: Number(req.body.categoryId),
      subject: req.body.subject,
      description: req.body.description,
      priority: req.body.priority,
      files: req.files || [],
      ipAddress: req.ip,
    });
    return res.status(201).json({ success: true, message: 'Request created successfully', data: created });
  } catch (err) {
    return next(err);
  }
}

async function listRequests(req, res, next) {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 15));
    const offset = (page - 1) * limit;

    const where = {};
    if (req.user.role === 'employee') where.employeeId = req.user.id;
    else if (req.user.role === 'manager') where.departmentId = req.user.departmentId;
    else if (req.user.role === 'agent') {
      where.departmentId = req.user.departmentId;
      where[Op.or] = [{ assignedAgentId: req.user.id }, { assignedAgentId: null }];
    }

    if (req.query.status) where.status = req.query.status;
    if (req.query.priority) where.priority = req.query.priority;
    if (req.query.departmentId && req.user.role === 'admin') where.departmentId = req.query.departmentId;
    if (req.query.q) {
      const term = `%${req.query.q.trim()}%`;
      where[Op.and] = [
        ...(where[Op.and] || []),
        { [Op.or]: [{ ticketNumber: { [Op.like]: term } }, { subject: { [Op.like]: term } }] },
      ];
    }

    const sortDir = req.query.sort === 'oldest' ? 'ASC' : 'DESC';
    const { count, rows } = await ServiceRequest.findAndCountAll({
      where,
      include: [
        { model: Department, as: 'department', attributes: ['id', 'name'] },
        { model: Category, as: 'category', attributes: ['id', 'name'] },
        { model: User, as: 'assignedAgent', attributes: ['id', 'name'] },
      ],
      order: [['createdAt', sortDir]],
      limit,
      offset,
    });

    return res.json({
      success: true,
      message: 'Requests fetched',
      data: { items: rows, page, limit, totalItems: count, totalPages: Math.ceil(count / limit) },
    });
  } catch (err) {
    return next(err);
  }
}

async function getRequest(req, res, next) {
  try {
    const request = await ServiceRequest.findByPk(req.params.id, {
      include: [
        { model: Department, as: 'department', attributes: ['id', 'name'] },
        { model: Category, as: 'category', attributes: ['id', 'name'] },
        { model: User, as: 'employee', attributes: ['id', 'name', 'email'] },
        { model: User, as: 'assignedAgent', attributes: ['id', 'name', 'email'] },
        { model: Attachment, as: 'attachments' },
      ],
    });
    if (!request) return res.status(404).json({ success: false, message: 'Request not found' });
    if (!canAccessRequest(req.user, request)) return res.status(403).json({ success: false, message: 'Forbidden' });
    return res.json({ success: true, message: 'Request fetched', data: request });
  } catch (err) {
    return next(err);
  }
}

async function updateRequest(req, res, next) {
  try {
    const request = await ServiceRequest.findByPk(req.params.id);
    if (!request) return res.status(404).json({ success: false, message: 'Request not found' });
    if (!canAccessRequest(req.user, request)) return res.status(403).json({ success: false, message: 'Forbidden' });
    if (req.user.role === 'employee' && request.status !== 'OPEN') {
      return res.status(400).json({ success: false, message: 'Employees can only edit OPEN requests' });
    }
    await request.update({
      ...(req.body.subject ? { subject: req.body.subject } : {}),
      ...(req.body.description ? { description: req.body.description } : {}),
    });
    return res.json({ success: true, message: 'Request updated', data: request });
  } catch (err) {
    return next(err);
  }
}

async function updateStatus(req, res, next) {
  try {
    const request = await ServiceRequest.findByPk(req.params.id);
    if (!request) return res.status(404).json({ success: false, message: 'Request not found' });
    if (!canAccessRequest(req.user, request)) return res.status(403).json({ success: false, message: 'Forbidden' });

    if (req.user.role === 'employee' && !['CLOSED', 'REOPENED', 'CANCELLED'].includes(req.body.status)) {
      return res.status(403).json({ success: false, message: 'Forbidden status change for employee' });
    }

    const updated = await requestService.transitionStatus({
      requestId: request.id,
      actor: req.user,
      newStatus: req.body.status,
      resolutionNotes: req.body.resolutionNotes,
      reason: req.body.reason,
      ipAddress: req.ip,
    });
    return res.json({ success: true, message: 'Status updated', data: updated });
  } catch (err) {
    return next(err);
  }
}

async function reopenRequest(req, res, next) {
  try {
    const request = await ServiceRequest.findByPk(req.params.id);
    if (!request) return res.status(404).json({ success: false, message: 'Request not found' });
    if (!canAccessRequest(req.user, request)) return res.status(403).json({ success: false, message: 'Forbidden' });

    const updated = await requestService.transitionStatus({
      requestId: request.id,
      actor: req.user,
      newStatus: 'REOPENED',
      reason: req.body.reason || 'Reopened via API',
      ipAddress: req.ip,
    });
    return res.json({ success: true, message: 'Request reopened', data: updated });
  } catch (err) {
    return next(err);
  }
}

async function assignAgent(req, res, next) {
  try {
    const request = await ServiceRequest.findByPk(req.params.id);
    if (!request) return res.status(404).json({ success: false, message: 'Request not found' });
    if (!canAccessRequest(req.user, request)) return res.status(403).json({ success: false, message: 'Forbidden' });

    const updated = await assignmentService.assignRequest({
      requestId: request.id,
      agentId: Number(req.body.agentId),
      actorId: req.user.id,
      reason: req.body.reason,
      ipAddress: req.ip,
    });
    return res.json({ success: true, message: 'Agent assigned', data: updated });
  } catch (err) {
    return next(err);
  }
}

async function updatePriority(req, res, next) {
  try {
    const request = await ServiceRequest.findByPk(req.params.id);
    if (!request) return res.status(404).json({ success: false, message: 'Request not found' });
    if (!canAccessRequest(req.user, request)) return res.status(403).json({ success: false, message: 'Forbidden' });

    const updated = await requestService.changePriority({
      requestId: request.id,
      actor: req.user,
      newPriority: req.body.priority,
      reason: req.body.reason,
      ipAddress: req.ip,
    });
    return res.json({ success: true, message: 'Priority updated', data: updated });
  } catch (err) {
    return next(err);
  }
}

async function escalate(req, res, next) {
  try {
    const request = await ServiceRequest.findByPk(req.params.id);
    if (!request) return res.status(404).json({ success: false, message: 'Request not found' });
    if (!canAccessRequest(req.user, request)) return res.status(403).json({ success: false, message: 'Forbidden' });

    const result = await escalationService.escalateRequest({
      requestId: request.id,
      escalatedBy: req.user.id,
      reason: req.body.reason,
      newPriority: req.body.newPriority,
      ipAddress: req.ip,
    });
    return res.json({ success: true, message: 'Request escalated', data: result });
  } catch (err) {
    return next(err);
  }
}

async function listComments(req, res, next) {
  try {
    const request = await ServiceRequest.findByPk(req.params.id);
    if (!request) return res.status(404).json({ success: false, message: 'Request not found' });
    if (!canAccessRequest(req.user, request)) return res.status(403).json({ success: false, message: 'Forbidden' });

    const where = { requestId: request.id };
    if (req.user.role === 'employee') where.isInternal = false;

    const comments = await Comment.findAll({
      where,
      include: [{ model: User, as: 'author', attributes: ['id', 'name', 'role'] }],
      order: [['createdAt', 'ASC']],
    });
    return res.json({ success: true, message: 'Comments fetched', data: comments });
  } catch (err) {
    return next(err);
  }
}

async function addComment(req, res, next) {
  try {
    const request = await ServiceRequest.findByPk(req.params.id);
    if (!request) return res.status(404).json({ success: false, message: 'Request not found' });
    if (!canAccessRequest(req.user, request)) return res.status(403).json({ success: false, message: 'Forbidden' });

    const comment = await requestService.addComment({
      requestId: request.id,
      actor: req.user,
      message: req.body.message,
      isInternal: Boolean(req.body.isInternal),
      ipAddress: req.ip,
    });
    return res.status(201).json({ success: true, message: 'Comment added', data: comment });
  } catch (err) {
    return next(err);
  }
}

async function uploadAttachments(req, res, next) {
  try {
    const request = await ServiceRequest.findByPk(req.params.id);
    if (!request) return res.status(404).json({ success: false, message: 'Request not found' });
    if (!canAccessRequest(req.user, request)) return res.status(403).json({ success: false, message: 'Forbidden' });

    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ success: false, message: 'No files uploaded' });
    }

    const created = await Attachment.bulkCreate(
      req.files.map((f) => ({
        requestId: request.id,
        uploadedBy: req.user.id,
        originalFileName: f.originalname,
        storedFileName: f.filename,
        filePath: f.path,
        mimeType: f.mimetype,
        fileSize: f.size,
      }))
    );
    return res.status(201).json({ success: true, message: 'Attachments uploaded', data: created });
  } catch (err) {
    return next(err);
  }
}

async function downloadAttachment(req, res, next) {
  try {
    const attachment = await Attachment.findByPk(req.params.id, {
      include: [{ model: ServiceRequest, as: 'request' }],
    });
    if (!attachment || !attachment.request) return res.status(404).json({ success: false, message: 'Attachment not found' });
    if (!canAccessRequest(req.user, attachment.request)) return res.status(403).json({ success: false, message: 'Forbidden' });

    const safeFileName = path.basename(attachment.storedFileName);
    const resolvedPath = path.resolve(uploadDir, safeFileName);
    if (!resolvedPath.startsWith(uploadDir) || !fs.existsSync(resolvedPath)) {
      return res.status(404).json({ success: false, message: 'File not found on server' });
    }
    return res.download(resolvedPath, attachment.originalFileName);
  } catch (err) {
    return next(err);
  }
}

async function getRequestSla(req, res, next) {
  try {
    const request = await ServiceRequest.findByPk(req.params.id);
    if (!request) return res.status(404).json({ success: false, message: 'Request not found' });
    if (!canAccessRequest(req.user, request)) return res.status(403).json({ success: false, message: 'Forbidden' });

    return res.json({
      success: true,
      message: 'SLA details fetched',
      data: {
        slaPolicyId: request.slaPolicyId,
        responseDeadline: request.responseDeadline,
        resolutionDeadline: request.resolutionDeadline,
        firstResponseAt: request.firstResponseAt,
        resolvedAt: request.resolvedAt,
        responseSlaStatus: request.responseSlaStatus,
        resolutionSlaStatus: request.resolutionSlaStatus,
        remaining: slaService.calculateRemainingTime(request.resolutionDeadline),
      },
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  createRequest,
  listRequests,
  getRequest,
  updateRequest,
  updateStatus,
  reopenRequest,
  assignAgent,
  updatePriority,
  escalate,
  listComments,
  addComment,
  uploadAttachments,
  downloadAttachment,
  getRequestSla,
};
