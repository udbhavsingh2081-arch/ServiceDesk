const { Department, Category, SLAPolicy } = require('../../models');
const notificationService = require('../../services/notificationService');
const reportService = require('../../services/reportService');

async function listDepartments(_req, res, next) {
  try {
    const depts = await Department.findAll({ order: [['name', 'ASC']] });
    return res.json({ success: true, message: 'Departments fetched', data: depts });
  } catch (err) {
    return next(err);
  }
}

async function getDepartment(req, res, next) {
  try {
    const dept = await Department.findByPk(req.params.id);
    if (!dept) return res.status(404).json({ success: false, message: 'Department not found' });
    return res.json({ success: true, message: 'Department fetched', data: dept });
  } catch (err) {
    return next(err);
  }
}

async function createDepartment(req, res, next) {
  try {
    const dept = await Department.create(req.body);
    return res.status(201).json({ success: true, message: 'Department created', data: dept });
  } catch (err) {
    return next(err);
  }
}

async function updateDepartment(req, res, next) {
  try {
    const dept = await Department.findByPk(req.params.id);
    if (!dept) return res.status(404).json({ success: false, message: 'Department not found' });
    await dept.update(req.body);
    return res.json({ success: true, message: 'Department updated', data: dept });
  } catch (err) {
    return next(err);
  }
}

async function listCategories(_req, res, next) {
  try {
    const cats = await Category.findAll({ order: [['name', 'ASC']] });
    return res.json({ success: true, message: 'Categories fetched', data: cats });
  } catch (err) {
    return next(err);
  }
}

async function listDepartmentCategories(req, res, next) {
  try {
    const cats = await Category.findAll({
      where: { departmentId: req.params.departmentId, isActive: true },
      order: [['name', 'ASC']],
    });
    return res.json({ success: true, message: 'Department categories fetched', data: cats });
  } catch (err) {
    return next(err);
  }
}

async function createCategory(req, res, next) {
  try {
    const cat = await Category.create(req.body);
    return res.status(201).json({ success: true, message: 'Category created', data: cat });
  } catch (err) {
    return next(err);
  }
}

async function updateCategory(req, res, next) {
  try {
    const cat = await Category.findByPk(req.params.id);
    if (!cat) return res.status(404).json({ success: false, message: 'Category not found' });
    await cat.update(req.body);
    return res.json({ success: true, message: 'Category updated', data: cat });
  } catch (err) {
    return next(err);
  }
}

async function listSlaPolicies(_req, res, next) {
  try {
    const policies = await SLAPolicy.findAll({ order: [['priority', 'ASC']] });
    return res.json({ success: true, message: 'SLA policies fetched', data: policies });
  } catch (err) {
    return next(err);
  }
}

async function listNotifications(req, res, next) {
  try {
    const [items, unreadCount] = await Promise.all([
      notificationService.getUserNotifications(req.user.id, 30),
      notificationService.getUnreadCount(req.user.id),
    ]);
    return res.json({ success: true, message: 'Notifications fetched', data: { items, unreadCount } });
  } catch (err) {
    return next(err);
  }
}

async function markNotificationRead(req, res, next) {
  try {
    await notificationService.markAsRead(req.params.id, req.user.id);
    return res.json({ success: true, message: 'Notification marked as read' });
  } catch (err) {
    return next(err);
  }
}

async function markAllNotificationsRead(req, res, next) {
  try {
    await notificationService.markAllAsRead(req.user.id);
    return res.json({ success: true, message: 'All notifications marked as read' });
  } catch (err) {
    return next(err);
  }
}

function dashboardByRole(roleScope) {
  return async (req, res, next) => {
    try {
      let where = {};
      if (roleScope === 'employee') where = { employeeId: req.user.id };
      else if (roleScope === 'agent') where = { assignedAgentId: req.user.id };
      else if (roleScope === 'manager') where = { departmentId: req.user.departmentId };

      const metrics = await reportService.getScopedMetrics(where);
      return res.json({ success: true, message: `${roleScope} dashboard metrics`, data: metrics });
    } catch (err) {
      return next(err);
    }
  };
}

async function reportRequests(req, res, next) {
  try {
    const where = req.user.role === 'manager' ? { departmentId: req.user.departmentId } : {};
    const data = await reportService.getGroupings(where);
    return res.json({ success: true, message: 'Request report', data });
  } catch (err) {
    return next(err);
  }
}

async function reportSla(req, res, next) {
  try {
    const where = req.user.role === 'manager' ? { departmentId: req.user.departmentId } : {};
    const data = await reportService.getScopedMetrics(where);
    return res.json({ success: true, message: 'SLA report', data });
  } catch (err) {
    return next(err);
  }
}

async function reportAgents(req, res, next) {
  try {
    const deptId = req.user.role === 'manager' ? req.user.departmentId : null;
    const data = await reportService.getAgentWorkload(deptId);
    return res.json({ success: true, message: 'Agent workload report', data });
  } catch (err) {
    return next(err);
  }
}

async function reportFeedback(req, res, next) {
  try {
    const where = req.user.role === 'manager' ? { departmentId: req.user.departmentId } : {};
    const data = await reportService.getFeedbackSummary(where);
    return res.json({ success: true, message: 'Feedback report', data });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listDepartments,
  getDepartment,
  createDepartment,
  updateDepartment,
  listCategories,
  listDepartmentCategories,
  createCategory,
  updateCategory,
  listSlaPolicies,
  listNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  dashboardByRole,
  reportRequests,
  reportSla,
  reportAgents,
  reportFeedback,
};
