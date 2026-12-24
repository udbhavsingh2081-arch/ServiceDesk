const express = require('express');
const rateLimit = require('express-rate-limit');
const isLoggedIn = require('../../middleware/isLoggedIn');
const { isEmployee, isAgent, isManager, isAdmin, requireRole } = require('../../middleware/roles');
const validate = require('../../middleware/validate');
const upload = require('../../middleware/upload');

const { registerSchema, loginSchema, updateProfileSchema } = require('../../validators/authValidator');
const { departmentSchema, categorySchema } = require('../../validators/userValidator');
const {
  createRequestSchema,
  updateRequestSchema,
  assignRequestSchema,
  statusChangeSchema,
  priorityChangeSchema,
  escalateRequestSchema,
  commentSchema,
} = require('../../validators/requestValidator');

const apiAuth = require('../../controllers/api/apiAuthController');
const apiReq = require('../../controllers/api/apiRequestController');
const apiAdmin = require('../../controllers/api/apiAdminController');
const { runSlaCheckCycle } = require('../../jobs/slaMonitorJob');

const router = express.Router();

// Vercel Cron / external scheduler trigger for SLA breach detection
router.get('/cron/sla', async (req, res, next) => {
  try {
    if (process.env.CRON_SECRET && req.headers.authorization !== `Bearer ${process.env.CRON_SECRET}`) {
      return res.status(401).json({ success: false, message: 'Unauthorized cron trigger' });
    }
    await runSlaCheckCycle();
    return res.json({ success: true, message: 'SLA check cycle completed' });
  } catch (err) {
    return next(err);
  }
});

const apiAuthLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many authentication attempts. Try again later.' },
});

// Auth
router.post('/auth/register', apiAuthLimiter, validate(registerSchema), apiAuth.register);
router.post('/auth/login', apiAuthLimiter, validate(loginSchema), apiAuth.login);
router.post('/auth/logout', isLoggedIn, apiAuth.logout);
router.get('/auth/me', isLoggedIn, apiAuth.me);

// Employees
router.get('/employees/me', isLoggedIn, apiAuth.me);
router.put('/employees/me', isLoggedIn, validate(updateProfileSchema), apiAuth.updateMe);

// Departments
router.get('/departments', isLoggedIn, apiAdmin.listDepartments);
router.get('/departments/:id', isLoggedIn, apiAdmin.getDepartment);
router.post('/departments', isLoggedIn, isAdmin, validate(departmentSchema), apiAdmin.createDepartment);
router.put('/departments/:id', isLoggedIn, isAdmin, validate(departmentSchema), apiAdmin.updateDepartment);

// Categories
router.get('/categories', isLoggedIn, apiAdmin.listCategories);
router.get('/departments/:departmentId/categories', isLoggedIn, apiAdmin.listDepartmentCategories);
router.post('/categories', isLoggedIn, isAdmin, validate(categorySchema), apiAdmin.createCategory);
router.put('/categories/:id', isLoggedIn, isAdmin, validate(categorySchema), apiAdmin.updateCategory);

// Service Requests
router.post('/requests', isLoggedIn, requireRole('employee', 'admin'), upload.array('attachments', 5), validate(createRequestSchema), apiReq.createRequest);
router.get('/requests', isLoggedIn, apiReq.listRequests);
router.get('/requests/:id', isLoggedIn, apiReq.getRequest);
router.put('/requests/:id', isLoggedIn, validate(updateRequestSchema), apiReq.updateRequest);
router.patch('/requests/:id/status', isLoggedIn, validate(statusChangeSchema), apiReq.updateStatus);
router.patch('/requests/:id/assign', isLoggedIn, requireRole('manager', 'admin'), validate(assignRequestSchema), apiReq.assignAgent);
router.patch('/requests/:id/priority', isLoggedIn, requireRole('agent', 'manager', 'admin'), validate(priorityChangeSchema), apiReq.updatePriority);
router.patch('/requests/:id/escalate', isLoggedIn, requireRole('manager', 'admin'), validate(escalateRequestSchema), apiReq.escalate);
router.patch('/requests/:id/reopen', isLoggedIn, requireRole('employee', 'admin'), apiReq.reopenRequest);

// Comments & Attachments
router.get('/requests/:id/comments', isLoggedIn, apiReq.listComments);
router.post('/requests/:id/comments', isLoggedIn, validate(commentSchema), apiReq.addComment);
router.post('/requests/:id/attachments', isLoggedIn, upload.array('attachments', 5), apiReq.uploadAttachments);
router.get('/attachments/:id', isLoggedIn, apiReq.downloadAttachment);

// SLA
router.get('/sla/policies', isLoggedIn, apiAdmin.listSlaPolicies);
router.get('/requests/:id/sla', isLoggedIn, apiReq.getRequestSla);

// Notifications
router.get('/notifications', isLoggedIn, apiAdmin.listNotifications);
router.patch('/notifications/read-all', isLoggedIn, apiAdmin.markAllNotificationsRead);
router.patch('/notifications/:id/read', isLoggedIn, apiAdmin.markNotificationRead);

// Dashboards
router.get('/dashboard/employee', isLoggedIn, isEmployee, apiAdmin.dashboardByRole('employee'));
router.get('/dashboard/agent', isLoggedIn, isAgent, apiAdmin.dashboardByRole('agent'));
router.get('/dashboard/manager', isLoggedIn, isManager, apiAdmin.dashboardByRole('manager'));
router.get('/dashboard/admin', isLoggedIn, isAdmin, apiAdmin.dashboardByRole('admin'));

// Reports
router.get('/reports/requests', isLoggedIn, requireRole('manager', 'admin'), apiAdmin.reportRequests);
router.get('/reports/sla', isLoggedIn, requireRole('manager', 'admin'), apiAdmin.reportSla);
router.get('/reports/agents', isLoggedIn, requireRole('manager', 'admin'), apiAdmin.reportAgents);
router.get('/reports/feedback', isLoggedIn, requireRole('manager', 'admin'), apiAdmin.reportFeedback);

module.exports = router;
