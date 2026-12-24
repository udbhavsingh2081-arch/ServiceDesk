const Joi = require('joi');

const createUserSchema = Joi.object({
  name: Joi.string().trim().min(2).max(120).required(),
  email: Joi.string().trim().email({ tlds: { allow: false } }).max(160).lowercase().required(),
  password: Joi.string().min(8).max(100).required(),
  role: Joi.string().valid('employee', 'agent', 'manager', 'admin').required(),
  employeeCode: Joi.string().trim().max(40).allow('', null).optional(),
  departmentId: Joi.number().integer().positive().allow('', null).optional(),
  phone: Joi.string().trim().max(30).allow('', null).optional(),
  designation: Joi.string().trim().max(100).allow('', null).optional(),
  isActive: Joi.boolean().optional(),
});

const updateUserSchema = Joi.object({
  name: Joi.string().trim().min(2).max(120).required(),
  role: Joi.string().valid('employee', 'agent', 'manager', 'admin').required(),
  employeeCode: Joi.string().trim().max(40).allow('', null).optional(),
  departmentId: Joi.number().integer().positive().allow('', null).optional(),
  phone: Joi.string().trim().max(30).allow('', null).optional(),
  designation: Joi.string().trim().max(100).allow('', null).optional(),
  isActive: Joi.alternatives().try(Joi.boolean(), Joi.string().valid('true', 'false', 'on', '1', '0')).optional(),
});

const departmentSchema = Joi.object({
  name: Joi.string().trim().min(2).max(100).required(),
  description: Joi.string().trim().max(1000).allow('', null).optional(),
  managerId: Joi.number().integer().positive().allow('', null).optional(),
  isActive: Joi.alternatives().try(Joi.boolean(), Joi.string().valid('true', 'false', 'on', '1', '0')).optional(),
});

const categorySchema = Joi.object({
  departmentId: Joi.number().integer().positive().required(),
  name: Joi.string().trim().min(2).max(100).required(),
  description: Joi.string().trim().max(1000).allow('', null).optional(),
  isActive: Joi.alternatives().try(Joi.boolean(), Joi.string().valid('true', 'false', 'on', '1', '0')).optional(),
});

module.exports = {
  createUserSchema,
  updateUserSchema,
  departmentSchema,
  categorySchema,
};
