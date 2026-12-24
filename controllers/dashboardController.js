const { Op } = require('sequelize');
const { ServiceRequest, Department, User, ActivityLog } = require('../models');
const reportService = require('../services/reportService');
const slaService = require('../services/slaService');

function redirectByRole(req, res) {
  const role = req.user.role;
  if (role === 'admin') return res.redirect('/dashboard/admin');
  if (role === 'manager') return res.redirect('/dashboard/manager');
  if (role === 'agent') return res.redirect('/dashboard/agent');
  return res.redirect('/dashboard/employee');
}

async function employeeDashboard(req, res, next) {
  try {
    const whereScope = { employeeId: req.user.id };
    const [metrics, recentRequests] = await Promise.all([
      reportService.getScopedMetrics(whereScope),
      ServiceRequest.findAll({
        where: whereScope,
        include: [{ model: Department, as: 'department', attributes: ['name'] }],
        order: [['updatedAt', 'DESC']],
        limit: 8,
      }),
    ]);

    const enriched = recentRequests.map((r) => ({
      ...r.toJSON(),
      remaining: slaService.calculateRemainingTime(r.resolutionDeadline),
    }));

    return res.render('employee/dashboard', {
      title: 'Employee Dashboard',
      metrics,
      recentRequests: enriched,
    });
  } catch (err) {
    return next(err);
  }
}

async function agentDashboard(req, res, next) {
  try {
    const assignedWhere = { assignedAgentId: req.user.id };
    const queueWhere = { departmentId: req.user.departmentId, assignedAgentId: null, status: { [Op.in]: ['OPEN', 'REOPENED'] } };

    const [metrics, assignedRequests, queueRequests] = await Promise.all([
      reportService.getScopedMetrics(assignedWhere),
      ServiceRequest.findAll({
        where: { ...assignedWhere, status: { [Op.notIn]: ['CLOSED', 'CANCELLED'] } },
        include: [{ model: User, as: 'employee', attributes: ['name'] }],
        order: [['resolutionDeadline', 'ASC']],
        limit: 10,
      }),
      ServiceRequest.findAll({
        where: queueWhere,
        include: [{ model: User, as: 'employee', attributes: ['name'] }],
        order: [['createdAt', 'ASC']],
        limit: 10,
      }),
    ]);

    return res.render('agent/dashboard', {
      title: 'Agent Workspace',
      metrics,
      assignedRequests: assignedRequests.map((r) => ({ ...r.toJSON(), remaining: slaService.calculateRemainingTime(r.resolutionDeadline) })),
      queueRequests,
    });
  } catch (err) {
    return next(err);
  }
}

async function managerDashboard(req, res, next) {
  try {
    const deptId = req.user.departmentId;
    const whereScope = { departmentId: deptId };
    const [metrics, workload, recentEscalations, overdueRequests] = await Promise.all([
      reportService.getScopedMetrics(whereScope),
      reportService.getAgentWorkload(deptId),
      reportService.getRecentEscalations(deptId, 5),
      ServiceRequest.findAll({
        where: {
          ...whereScope,
          status: { [Op.in]: ['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'PENDING_EMPLOYEE', 'REOPENED'] },
          resolutionSlaStatus: 'BREACHED',
        },
        include: [{ model: User, as: 'assignedAgent', attributes: ['name'] }],
        order: [['resolutionDeadline', 'ASC']],
        limit: 8,
      }),
    ]);

    return res.render('manager/dashboard', {
      title: 'Manager Dashboard',
      metrics,
      workload,
      recentEscalations,
      overdueRequests,
    });
  } catch (err) {
    return next(err);
  }
}

async function adminDashboard(req, res, next) {
  try {
    const [
      metrics,
      groupings,
      totalEmployees,
      totalAgents,
      totalManagers,
      recentActivity,
    ] = await Promise.all([
      reportService.getScopedMetrics({}),
      reportService.getGroupings({}),
      User.count({ where: { role: 'employee', isActive: true } }),
      User.count({ where: { role: 'agent', isActive: true } }),
      User.count({ where: { role: 'manager', isActive: true } }),
      ActivityLog.findAll({
        include: [{ model: User, as: 'actor', attributes: ['name', 'email'] }],
        order: [['createdAt', 'DESC']],
        limit: 12,
      }),
    ]);

    return res.render('admin/dashboard', {
      title: 'Admin Dashboard',
      metrics,
      groupings,
      userCounts: { totalEmployees, totalAgents, totalManagers },
      recentActivity,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  redirectByRole,
  employeeDashboard,
  agentDashboard,
  managerDashboard,
  adminDashboard,
};
