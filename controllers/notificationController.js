const notificationService = require('../services/notificationService');

async function listNotifications(req, res, next) {
  try {
    const notifications = await notificationService.getUserNotifications(req.user.id, 50);
    return res.render('notifications/index', {
      title: 'Notifications',
      notifications,
    });
  } catch (err) {
    return next(err);
  }
}

async function markRead(req, res, next) {
  try {
    await notificationService.markAsRead(req.params.id, req.user.id);
    return res.redirect(req.get('Referrer') || '/notifications');
  } catch (err) {
    return next(err);
  }
}

async function markAllRead(req, res, next) {
  try {
    await notificationService.markAllAsRead(req.user.id);
    req.flash('success', 'All notifications marked as read.');
    return res.redirect('/notifications');
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listNotifications,
  markRead,
  markAllRead,
};
