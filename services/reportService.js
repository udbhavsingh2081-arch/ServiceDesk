const { Op, fn, col, literal } = require('sequelize');
const { ServiceRequest, Department, Category, User, Feedback, Escalation } = require('../models');

async function getScopedMetrics(whereScope = {}) {
  const nonCancelledWhere = { ...whereScope, status: { [Op.ne]: 'CANCELLED' } };

  const [
    totalRequests,
    openRequests,
    inProgressRequests,
    resolvedRequests,
    overdueRequests,
    reopenedRequests,
    slaMetCount,
    slaEvaluatedCount,
  ] = await Promise.all([
    ServiceRequest.count({ where: whereScope }),
    ServiceRequest.count({ where: { ...whereScope, status: { [Op.in]: ['OPEN', 'ASSIGNED', 'REOPENED'] } } }),
    ServiceRequest.count({ where: { ...whereScope, status: { [Op.in]: ['IN_PROGRESS', 'PENDING_EMPLOYEE'] } } }),
    ServiceRequest.count({ where: { ...whereScope, status: { [Op.in]: ['RESOLVED', 'CLOSED'] } } }),
    ServiceRequest.count({
      where: {
        ...whereScope,
        status: { [Op.in]: ['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'PENDING_EMPLOYEE', 'REOPENED'] },
        resolutionSlaStatus: 'BREACHED',
      },
    }),
    ServiceRequest.count({ where: { ...whereScope, status: 'REOPENED' } }),
    ServiceRequest.count({
      where: {
        ...nonCancelledWhere,
        resolutionSlaStatus: 'MET',
      },
    }),
    ServiceRequest.count({
      where: {
        ...nonCancelledWhere,
        resolutionSlaStatus: { [Op.in]: ['MET', 'BREACHED'] },
      },
    }),
  ]);

  const timeAverages = await ServiceRequest.findOne({
    where: nonCancelledWhere,
    attributes: [
      [fn('AVG', literal('TIMESTAMPDIFF(MINUTE, createdAt, firstResponseAt)')), 'avgFirstResponseMinutes'],
      [fn('AVG', literal('TIMESTAMPDIFF(MINUTE, createdAt, resolvedAt)')), 'avgResolutionMinutes'],
    ],
    raw: true,
  });

  const slaCompliancePercent =
    slaEvaluatedCount > 0 ? Math.round((slaMetCount / slaEvaluatedCount) * 100) : 100;
  const reopenedPercent =
    totalRequests > 0 ? Math.round((reopenedRequests / totalRequests) * 100) : 0;

  return {
    totalRequests,
    openRequests,
    inProgressRequests,
    resolvedRequests,
    overdueRequests,
    reopenedRequests,
    reopenedPercent,
    slaCompliancePercent,
    avgFirstResponseMinutes: timeAverages && timeAverages.avgFirstResponseMinutes
      ? Math.round(Number(timeAverages.avgFirstResponseMinutes))
      : 0,
    avgResolutionMinutes: timeAverages && timeAverages.avgResolutionMinutes
      ? Math.round(Number(timeAverages.avgResolutionMinutes))
      : 0,
  };
}

async function getGroupings(whereScope = {}) {
  const [byStatus, byPriority, byDepartment] = await Promise.all([
    ServiceRequest.findAll({
      where: whereScope,
      attributes: ['status', [fn('COUNT', col('ServiceRequest.id')), 'count']],
      group: ['status'],
      raw: true,
    }),
    ServiceRequest.findAll({
      where: whereScope,
      attributes: ['priority', [fn('COUNT', col('ServiceRequest.id')), 'count']],
      group: ['priority'],
      raw: true,
    }),
    ServiceRequest.findAll({
      where: whereScope,
      attributes: [
        'departmentId',
        [fn('COUNT', col('ServiceRequest.id')), 'count'],
      ],
      include: [{ model: Department, as: 'department', attributes: ['name'] }],
      group: ['departmentId', 'department.id', 'department.name'],
      raw: true,
      nest: true,
    }),
  ]);

  return { byStatus, byPriority, byDepartment };
}

async function getAgentWorkload(departmentId = null) {
  const agentWhere = { role: 'agent', isActive: true };
  if (departmentId) agentWhere.departmentId = departmentId;

  const agents = await User.findAll({
    where: agentWhere,
    attributes: ['id', 'name', 'email', 'departmentId'],
    include: [{ model: Department, as: 'department', attributes: ['name'] }],
    order: [['name', 'ASC']],
  });

  const rows = [];
  for (const agent of agents) {
    const [activeCount, resolvedCount] = await Promise.all([
      ServiceRequest.count({
        where: {
          assignedAgentId: agent.id,
          status: { [Op.in]: ['ASSIGNED', 'IN_PROGRESS', 'PENDING_EMPLOYEE', 'REOPENED'] },
        },
      }),
      ServiceRequest.count({
        where: {
          assignedAgentId: agent.id,
          status: { [Op.in]: ['RESOLVED', 'CLOSED'] },
        },
      }),
    ]);

    rows.push({
      id: agent.id,
      name: agent.name,
      department: agent.department ? agent.department.name : '-',
      activeCount,
      resolvedCount,
    });
  }
  return rows;
}

async function getFeedbackSummary(whereScope = {}) {
  const feedbacks = await Feedback.findAll({
    include: [
      {
        model: ServiceRequest,
        as: 'request',
        where: whereScope,
        attributes: ['id', 'ticketNumber', 'departmentId'],
      },
    ],
  });

  const totalFeedbacks = feedbacks.length;
  const avgRating =
    totalFeedbacks > 0
      ? Number((feedbacks.reduce((sum, f) => sum + f.rating, 0) / totalFeedbacks).toFixed(2))
      : 0;

  return { totalFeedbacks, avgRating };
}

async function getCategoryBreakdown(whereScope = {}) {
  return ServiceRequest.findAll({
    where: whereScope,
    attributes: ['categoryId', [fn('COUNT', col('ServiceRequest.id')), 'count']],
    include: [{ model: Category, as: 'category', attributes: ['name'] }],
    group: ['categoryId', 'category.id', 'category.name'],
    raw: true,
    nest: true,
  });
}

async function getRecentEscalations(departmentId = null, limit = 10) {
  const reqWhere = departmentId ? { departmentId } : {};
  return Escalation.findAll({
    include: [
      {
        model: ServiceRequest,
        as: 'request',
        where: reqWhere,
        attributes: ['id', 'ticketNumber', 'subject', 'priority', 'status'],
      },
      { model: User, as: 'actor', attributes: ['id', 'name'] },
    ],
    order: [['createdAt', 'DESC']],
    limit,
  });
}

module.exports = {
  getScopedMetrics,
  getGroupings,
  getAgentWorkload,
  getFeedbackSummary,
  getCategoryBreakdown,
  getRecentEscalations,
};
