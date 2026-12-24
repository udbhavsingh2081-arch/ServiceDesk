const express = require('express');
const notificationController = require('../controllers/notificationController');
const isLoggedIn = require('../middleware/isLoggedIn');

const router = express.Router();

router.use(isLoggedIn);

router.get('/', notificationController.listNotifications);
router.post('/read-all', notificationController.markAllRead);
router.post('/:id/read', notificationController.markRead);

module.exports = router;
