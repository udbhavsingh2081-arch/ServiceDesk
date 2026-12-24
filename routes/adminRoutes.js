const express = require('express');
const adminController = require('../controllers/adminController');
const isLoggedIn = require('../middleware/isLoggedIn');
const { isAdmin, requireRole } = require('../middleware/roles');
const validate = require('../middleware/validate');
const { createUserSchema, updateUserSchema, departmentSchema, categorySchema } = require('../validators/userValidator');
const { slaPolicySchema } = require('../validators/slaValidator');

const router = express.Router();

router.use(isLoggedIn);

// Reports accessible to Managers (dept) and Admins (all)
router.get('/reports', requireRole('manager', 'admin'), adminController.viewReports);

// Admin-only routes
router.get('/users', isAdmin, adminController.listUsers);
router.post('/users', isAdmin, validate(createUserSchema), adminController.createUser);
router.post('/users/:id', isAdmin, validate(updateUserSchema), adminController.updateUser);

router.get('/departments', isAdmin, adminController.listDepartments);
router.post('/departments', isAdmin, validate(departmentSchema), adminController.createDepartment);
router.post('/departments/:id', isAdmin, validate(departmentSchema), adminController.updateDepartment);

router.get('/categories', isAdmin, adminController.listCategories);
router.post('/categories', isAdmin, validate(categorySchema), adminController.createCategory);
router.post('/categories/:id', isAdmin, validate(categorySchema), adminController.updateCategory);

router.get('/sla', isAdmin, adminController.listSlaPolicies);
router.post('/sla', isAdmin, validate(slaPolicySchema), adminController.createSlaPolicy);
router.post('/sla/:id/toggle', isAdmin, adminController.toggleSlaPolicy);

router.get('/activity-logs', isAdmin, adminController.viewActivityLogs);

module.exports = router;
