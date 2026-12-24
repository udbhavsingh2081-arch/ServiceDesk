const Joi = require('joi');

const createRequestSchema = Joi.object({
  departmentId: Joi.number().integer().positive().required(),
  categoryId: Joi.number().integer().positive().required(),
  subject: Joi.string().trim().min(4).max(200).required(),
  description: Joi.string().trim().min(10).max(5000).required(),
  priority: Joi.string().valid('LOW', 'MEDIUM', 'HIGH', 'CRITICAL').default('MEDIUM'),
});

const updateRequestSchema = Joi.object({
  subject: Joi.string().trim().min(4).max(200).optional(),
  description: Joi.string().trim().min(10).max(5000).optional(),
});

const assignRequestSchema = Joi.object({
  agentId: Joi.number().integer().positive().required(),
  reason: Joi.string().trim().max(500).allow('', null).optional(),
});

const statusChangeSchema = Joi.object({
  status: Joi.string()
    .valid('OPEN', 'ASSIGNED', 'IN_PROGRESS', 'PENDING_EMPLOYEE', 'RESOLVED', 'CLOSED', 'REOPENED', 'CANCELLED')
    .required(),
  resolutionNotes: Joi.string().trim().max(3000).allow('', null).optional(),
  reason: Joi.string().trim().max(500).allow('', null).optional(),
});

const priorityChangeSchema = Joi.object({
  priority: Joi.string().valid('LOW', 'MEDIUM', 'HIGH', 'CRITICAL').required(),
  reason: Joi.string().trim().max(500).allow('', null).optional(),
});

const escalateRequestSchema = Joi.object({
  reason: Joi.string().trim().min(4).max(500).required(),
  newPriority: Joi.string().valid('LOW', 'MEDIUM', 'HIGH', 'CRITICAL').optional(),
});

const commentSchema = Joi.object({
  message: Joi.string().trim().min(1).max(3000).required(),
  isInternal: Joi.alternatives().try(Joi.boolean(), Joi.string().valid('true', 'false', 'on', '1', '0')).optional(),
});

const feedbackSchema = Joi.object({
  rating: Joi.number().integer().min(1).max(5).required(),
  comments: Joi.string().trim().max(1500).allow('', null).optional(),
});

module.exports = {
  createRequestSchema,
  updateRequestSchema,
  assignRequestSchema,
  statusChangeSchema,
  priorityChangeSchema,
  escalateRequestSchema,
  commentSchema,
  feedbackSchema,
};
