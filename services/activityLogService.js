const { ActivityLog } = require('../models');

async function logActivity({ userId = null, action, entityType, entityId = null, description, ipAddress = null }, transaction = null) {
  try {
    await ActivityLog.create(
      {
        userId,
        action,
        entityType,
        entityId,
        description: String(description).slice(0, 500),
        ipAddress,
      },
      transaction ? { transaction } : {}
    );
  } catch (err) {
    console.error('[ActivityLogService] Failed to write activity log:', err.message);
  }
}

module.exports = { logActivity };
