const bcrypt = require('bcryptjs');
const { Op } = require('sequelize');
const { User, Department, Category, SLAPolicy, ActivityLog } = require('../models');
const { logActivity } = require('../services/activityLogService');
const reportService = require('../services/reportService');

function toBool(val) {
  return val === true || val === 'true' || val === 'on' || val === '1';
}

async function listUsers(req, res, next) {
  try {
    const { q, role } = req.query;
    const where = {};
    if (role) where.role = role;
    if (q && q.trim()) {
      const term = `%${q.trim()}%`;
      where[Op.or] = [
        { name: { [Op.like]: term } },
        { email: { [Op.like]: term } },
        { employeeCode: { [Op.like]: term } },
      ];
    }

    const [users, departments] = await Promise.all([
      User.findAll({
        where,
        attributes: { exclude: ['password'] },
        include: [{ model: Department, as: 'department', attributes: ['id', 'name'] }],
        order: [['createdAt', 'DESC']],
      }),
      Department.findAll({ where: { isActive: true }, order: [['name', 'ASC']] }),
    ]);

    return res.render('admin/users', {
      title: 'User Management',
      users,
      departments,
      filters: { q: q || '', role: role || '' },
    });
  } catch (err) {
    return next(err);
  }
}

async function createUser(req, res, next) {
  try {
    const { name, email, password, role, employeeCode, departmentId, phone, designation } = req.body;
    const existing = await User.findOne({ where: { email } });
    if (existing) {
      req.flash('error', 'Email is already registered.');
      return res.redirect('/admin/users');
    }

    if (['agent', 'manager'].includes(role) && !departmentId) {
      req.flash('error', 'Agents and Managers must be assigned to a department.');
      return res.redirect('/admin/users');
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const created = await User.create({
      name,
      email,
      password: hashedPassword,
      role,
      employeeCode: employeeCode || null,
      departmentId: departmentId ? Number(departmentId) : null,
      phone: phone || null,
      designation: designation || null,
      isActive: true,
    });

    await logActivity({
      userId: req.user.id,
      action: 'ADMIN_CREATE_USER',
      entityType: 'User',
      entityId: created.id,
      description: `Created ${role} account for ${created.email}`,
      ipAddress: req.ip,
    });

    req.flash('success', `User ${created.name} created.`);
    return res.redirect('/admin/users');
  } catch (err) {
    return next(err);
  }
}

async function updateUser(req, res, next) {
  try {
    const target = await User.findByPk(req.params.id);
    if (!target) {
      req.flash('error', 'User not found.');
      return res.redirect('/admin/users');
    }

    const { name, role, employeeCode, departmentId, phone, designation, isActive } = req.body;
    const activeBool = isActive !== undefined ? toBool(isActive) : target.isActive;

    // Prevent removing/deactivating the last active admin
    if (target.role === 'admin' && (role !== 'admin' || !activeBool)) {
      const activeAdmins = await User.count({ where: { role: 'admin', isActive: true, id: { [Op.ne]: target.id } } });
      if (activeAdmins === 0) {
        req.flash('error', 'Cannot demote or deactivate the last active administrator.');
        return res.redirect('/admin/users');
      }
    }

    await target.update({
      name,
      role,
      employeeCode: employeeCode || null,
      departmentId: departmentId ? Number(departmentId) : null,
      phone: phone || null,
      designation: designation || null,
      isActive: activeBool,
    });

    await logActivity({
      userId: req.user.id,
      action: 'ADMIN_UPDATE_USER',
      entityType: 'User',
      entityId: target.id,
      description: `Updated user ${target.email} (role=${role}, active=${activeBool})`,
      ipAddress: req.ip,
    });

    req.flash('success', `Updated ${target.name}.`);
    return res.redirect('/admin/users');
  } catch (err) {
    return next(err);
  }
}

async function listDepartments(req, res, next) {
  try {
    const [departments, managers] = await Promise.all([
      Department.findAll({
        include: [{ model: User, as: 'manager', attributes: ['id', 'name', 'email'] }],
        order: [['name', 'ASC']],
      }),
      User.findAll({ where: { role: 'manager', isActive: true }, order: [['name', 'ASC']] }),
    ]);

    return res.render('departments/index', {
      title: 'Departments',
      departments,
      managers,
    });
  } catch (err) {
    return next(err);
  }
}

async function createDepartment(req, res, next) {
  try {
    const { name, description, managerId } = req.body;
    const dept = await Department.create({
      name,
      description: description || null,
      managerId: managerId ? Number(managerId) : null,
      isActive: true,
    });

    await logActivity({
      userId: req.user.id,
      action: 'CREATE_DEPARTMENT',
      entityType: 'Department',
      entityId: dept.id,
      description: `Created department ${dept.name}`,
      ipAddress: req.ip,
    });

    req.flash('success', `Department "${dept.name}" created.`);
    return res.redirect('/admin/departments');
  } catch (err) {
    return next(err);
  }
}

async function updateDepartment(req, res, next) {
  try {
    const dept = await Department.findByPk(req.params.id);
    if (!dept) {
      req.flash('error', 'Department not found.');
      return res.redirect('/admin/departments');
    }
    const { name, description, managerId, isActive } = req.body;
    await dept.update({
      name,
      description: description || null,
      managerId: managerId ? Number(managerId) : null,
      isActive: isActive !== undefined ? toBool(isActive) : dept.isActive,
    });

    req.flash('success', `Department "${dept.name}" updated.`);
    return res.redirect('/admin/departments');
  } catch (err) {
    return next(err);
  }
}

async function listCategories(req, res, next) {
  try {
    const [categories, departments] = await Promise.all([
      Category.findAll({
        include: [{ model: Department, as: 'department', attributes: ['id', 'name'] }],
        order: [['departmentId', 'ASC'], ['name', 'ASC']],
      }),
      Department.findAll({ where: { isActive: true }, order: [['name', 'ASC']] }),
    ]);

    return res.render('categories/index', {
      title: 'Request Categories',
      categories,
      departments,
    });
  } catch (err) {
    return next(err);
  }
}

async function createCategory(req, res, next) {
  try {
    const { departmentId, name, description } = req.body;
    const cat = await Category.create({
      departmentId: Number(departmentId),
      name,
      description: description || null,
      isActive: true,
    });
    req.flash('success', `Category "${cat.name}" created.`);
    return res.redirect('/admin/categories');
  } catch (err) {
    return next(err);
  }
}

async function updateCategory(req, res, next) {
  try {
    const cat = await Category.findByPk(req.params.id);
    if (!cat) {
      req.flash('error', 'Category not found.');
      return res.redirect('/admin/categories');
    }
    const { departmentId, name, description, isActive } = req.body;
    await cat.update({
      departmentId: Number(departmentId),
      name,
      description: description || null,
      isActive: isActive !== undefined ? toBool(isActive) : cat.isActive,
    });
    req.flash('success', `Category "${cat.name}" updated.`);
    return res.redirect('/admin/categories');
  } catch (err) {
    return next(err);
  }
}

async function listSlaPolicies(req, res, next) {
  try {
    const [policies, departments] = await Promise.all([
      SLAPolicy.findAll({
        include: [{ model: Department, as: 'department', attributes: ['id', 'name'] }],
        order: [['priority', 'ASC'], ['id', 'DESC']],
      }),
      Department.findAll({ where: { isActive: true }, order: [['name', 'ASC']] }),
    ]);

    return res.render('admin/sla', {
      title: 'SLA Policies',
      policies,
      departments,
    });
  } catch (err) {
    return next(err);
  }
}

async function createSlaPolicy(req, res, next) {
  try {
    const { name, priority, departmentId, firstResponseMinutes, resolutionMinutes, warningThresholdPercent, pauseOnPendingEmployee } = req.body;
    await SLAPolicy.create({
      name,
      priority,
      departmentId: departmentId ? Number(departmentId) : null,
      firstResponseMinutes: Number(firstResponseMinutes),
      resolutionMinutes: Number(resolutionMinutes),
      warningThresholdPercent: Number(warningThresholdPercent || 20),
      pauseOnPendingEmployee: pauseOnPendingEmployee !== undefined ? toBool(pauseOnPendingEmployee) : true,
      isActive: true,
    });
    req.flash('success', 'SLA Policy created (applies to new requests).');
    return res.redirect('/admin/sla');
  } catch (err) {
    return next(err);
  }
}

async function toggleSlaPolicy(req, res, next) {
  try {
    const policy = await SLAPolicy.findByPk(req.params.id);
    if (policy) {
      await policy.update({ isActive: !policy.isActive });
      req.flash('success', `SLA Policy "${policy.name}" ${policy.isActive ? 'activated' : 'deactivated'}.`);
    }
    return res.redirect('/admin/sla');
  } catch (err) {
    return next(err);
  }
}

async function viewReports(req, res, next) {
  try {
    const whereScope = req.user.role === 'manager' ? { departmentId: req.user.departmentId } : {};
    const deptFilter = req.user.role === 'manager' ? req.user.departmentId : null;

    const [metrics, groupings, workload, feedbackSummary, categoryBreakdown] = await Promise.all([
      reportService.getScopedMetrics(whereScope),
      reportService.getGroupings(whereScope),
      reportService.getAgentWorkload(deptFilter),
      reportService.getFeedbackSummary(whereScope),
      reportService.getCategoryBreakdown(whereScope),
    ]);

    return res.render('reports/index', {
      title: 'Reports & Analytics',
      metrics,
      groupings,
      workload,
      feedbackSummary,
      categoryBreakdown,
    });
  } catch (err) {
    return next(err);
  }
}

async function viewActivityLogs(req, res, next) {
  try {
    const logs = await ActivityLog.findAll({
      include: [{ model: User, as: 'actor', attributes: ['id', 'name', 'email', 'role'] }],
      order: [['createdAt', 'DESC']],
      limit: 100,
    });

    return res.render('admin/activity-logs', {
      title: 'Activity Audit Logs',
      logs,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listUsers,
  createUser,
  updateUser,
  listDepartments,
  createDepartment,
  updateDepartment,
  listCategories,
  createCategory,
  updateCategory,
  listSlaPolicies,
  createSlaPolicy,
  toggleSlaPolicy,
  viewReports,
  viewActivityLogs,
};
