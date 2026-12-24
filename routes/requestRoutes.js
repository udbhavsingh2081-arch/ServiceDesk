const express = require('express');
const requestController = require('../controllers/requestController');
const isLoggedIn = require('../middleware/isLoggedIn');
const { requireRole, isEmployee } = require('../middleware/roles');
const validate = require('../middleware/validate');
const upload = require('../middleware/upload');
const {
  createRequestSchema,
  assignRequestSchema,
  statusChangeSchema,
  priorityChangeSchema,
  escalateRequestSchema,
  commentSchema,
  feedbackSchema,
} = require('../validators/requestValidator');

const router = express.Router();

router.use(isLoggedIn);

router.get('/', requestController.listRequests);
router.get('/new', requireRole('employee', 'admin'), requestController.showCreateForm);
router.post(
  '/',
  requireRole('employee', 'admin'),
  upload.array('attachments', 5),
  validate(createRequestSchema),
  requestController.createRequest
);

router.get('/attachments/:attachmentId', requestController.downloadAttachment);
router.get('/:id', requestController.showRequestDetail);

router.post('/:id/assign', requireRole('manager', 'admin', 'agent'), requestController.assignAgent);
router.post('/:id/status', validate(statusChangeSchema), requestController.updateStatus);
router.post('/:id/priority', requireRole('agent', 'manager', 'admin'), validate(priorityChangeSchema), requestController.updatePriority);
router.post('/:id/escalate', requireRole('manager', 'admin'), validate(escalateRequestSchema), requestController.escalate);
router.post('/:id/comments', validate(commentSchema), requestController.addComment);
router.post('/:id/feedback', isEmployee, validate(feedbackSchema), requestController.submitFeedback);

module.exports = router;
