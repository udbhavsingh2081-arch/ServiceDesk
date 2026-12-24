const { Notification, User, Department } = require('../models');

async function createNotification({ userId, requestId = null, title, message, notificationType = 'INFO' }, transaction = null) {
  if (!userId) return null;
  return Notification.create(
    {
      userId,
      requestId,
      title: String(title).slice(0, 160),
      message: String(message).slice(0, 500),
      notificationType,
      isRead: false,
    },
    transaction ? { transaction } : {}
  );
}

async function notifyDepartmentManager(departmentId, payload, transaction = null) {
  const dept = await Department.findByPk(departmentId, transaction ? { transaction } : {});
  if (dept && dept.managerId) {
    return createNotification({ ...payload, userId: dept.managerId }, transaction);
  }
  const fallbackManager = await User.findOne({
    where: { departmentId, role: 'manager', isActive: true },
    ...(transaction ? { transaction } : {}),
  });
  if (fallbackManager) {
    return createNotification({ ...payload, userId: fallbackManager.id }, transaction);
  }
  return null;
}

async function getUnreadCount(userId) {
  return Notification.count({ where: { userId, isRead: false } });
}

async function getUserNotifications(userId, limit = 20) {
  return Notification.findAll({
    where: { userId },
    order: [['createdAt', 'DESC']],
    limit,
  });
}

async function markAsRead(notificationId, userId) {
  const [updated] = await Notification.update(
    { isRead: true },
    { where: { id: notificationId, userId } }
  );
  return updated > 0;
}

async function markAllAsRead(userId) {
  await Notification.update({ isRead: true }, { where: { userId, isRead: false } });
}

module.exports = {
  createNotification,
  notifyDepartmentManager,
  getUnreadCount,
  getUserNotifications,
  markAsRead,
  markAllAsRead,
};
