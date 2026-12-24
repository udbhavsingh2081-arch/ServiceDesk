const Joi = require('joi');

const slaPolicySchema = Joi.object({
  name: Joi.string().trim().min(2).max(120).required(),
  priority: Joi.string().valid('LOW', 'MEDIUM', 'HIGH', 'CRITICAL').required(),
  departmentId: Joi.number().integer().positive().allow('', null).optional(),
  firstResponseMinutes: Joi.number().integer().min(1).max(43200).required(),
  resolutionMinutes: Joi.number().integer().min(1).max(129600).required(),
  warningThresholdPercent: Joi.number().integer().min(5).max(80).default(20),
  pauseOnPendingEmployee: Joi.alternatives().try(Joi.boolean(), Joi.string().valid('true', 'false', 'on', '1', '0')).optional(),
  isActive: Joi.alternatives().try(Joi.boolean(), Joi.string().valid('true', 'false', 'on', '1', '0')).optional(),
});

module.exports = {
  slaPolicySchema,
};
