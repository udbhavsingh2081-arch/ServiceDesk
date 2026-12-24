const Joi = require('joi');

const registerSchema = Joi.object({
  name: Joi.string().trim().min(2).max(120).required(),
  email: Joi.string().trim().email({ tlds: { allow: false } }).max(160).lowercase().required(),
  password: Joi.string().min(8).max(100).required(),
  confirmPassword: Joi.string().valid(Joi.ref('password')).optional().messages({
    'any.only': 'Passwords do not match',
  }),
  employeeCode: Joi.string().trim().max(40).allow('', null).optional(),
  phone: Joi.string().trim().max(30).allow('', null).optional(),
  designation: Joi.string().trim().max(100).allow('', null).optional(),
});

const loginSchema = Joi.object({
  email: Joi.string().trim().email({ tlds: { allow: false } }).lowercase().required(),
  password: Joi.string().required(),
});

const updateProfileSchema = Joi.object({
  name: Joi.string().trim().min(2).max(120).required(),
  phone: Joi.string().trim().max(30).allow('', null).optional(),
  designation: Joi.string().trim().max(100).allow('', null).optional(),
});

module.exports = {
  registerSchema,
  loginSchema,
  updateProfileSchema,
};
