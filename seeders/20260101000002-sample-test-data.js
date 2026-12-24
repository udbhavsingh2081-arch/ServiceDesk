'use strict';

const sampleRequests = require('../tests/sampleData');

module.exports = {
  async up(queryInterface) {
    const existing = await queryInterface.sequelize.query(
      "SELECT COUNT(*) AS count FROM ServiceRequests WHERE ticketNumber LIKE 'SD-2026-100%'",
      { type: queryInterface.sequelize.QueryTypes.SELECT }
    );
    if (existing[0].count > 0) return;

    const now = new Date();
    const users = await queryInterface.sequelize.query('SELECT id, email FROM Users', {
      type: queryInterface.sequelize.QueryTypes.SELECT,
    });
    const userMap = Object.fromEntries(users.map((u) => [u.email, u.id]));

    const depts = await queryInterface.sequelize.query('SELECT id, name FROM Departments', {
      type: queryInterface.sequelize.QueryTypes.SELECT,
    });
    const deptMap = Object.fromEntries(depts.map((d) => [d.name, d.id]));

    const cats = await queryInterface.sequelize.query('SELECT id, departmentId, name FROM Categories', {
      type: queryInterface.sequelize.QueryTypes.SELECT,
    });
    const catMap = Object.fromEntries(cats.map((c) => [`${c.departmentId}:${c.name}`, c.id]));

    const policies = await queryInterface.sequelize.query('SELECT id, priority FROM SLAPolicies', {
      type: queryInterface.sequelize.QueryTypes.SELECT,
    });
    const policyMap = Object.fromEntries(policies.map((p) => [p.priority, p.id]));

    const employeeId = userMap['employee@servicedesk.local'];
    if (!employeeId) return;

    for (const item of sampleRequests) {
      const departmentId = deptMap[item.department];
      const categoryId = catMap[`${departmentId}:${item.category}`];
      const assignedAgentId = item.assignedAgentEmail ? userMap[item.assignedAgentEmail] : null;
      const slaPolicyId = policyMap[item.priority] || null;

      const isBreached = item.resolutionSlaStatus === 'BREACHED';
      const responseDeadline = new Date(now.getTime() + (isBreached ? -2 * 3600000 : 2 * 3600000));
      const resolutionDeadline = new Date(now.getTime() + (isBreached ? -1 * 3600000 : 12 * 3600000));
      const firstResponseAt = item.responseSlaStatus === 'MET' ? new Date(now.getTime() - 3600000) : null;
      const resolvedAt = item.status === 'RESOLVED' ? now : null;
      const slaPausedAt = item.status === 'PENDING_EMPLOYEE' ? now : null;

      await queryInterface.bulkInsert('ServiceRequests', [
        {
          ticketNumber: item.ticketNumber,
          employeeId,
          departmentId,
          categoryId,
          assignedAgentId,
          subject: item.subject,
          description: item.description,
          priority: item.priority,
          status: item.status,
          slaPolicyId,
          responseDeadline,
          resolutionDeadline,
          firstResponseAt,
          resolvedAt,
          slaPausedAt,
          slaPausedMinutes: 0,
          responseSlaStatus: item.responseSlaStatus,
          resolutionSlaStatus: item.resolutionSlaStatus,
          resolutionNotes: item.resolutionNotes || null,
          isEscalated: Boolean(item.isEscalated),
          escalationLevel: item.escalationLevel || 0,
          createdAt: now,
          updatedAt: now,
        },
      ]);

      const [inserted] = await queryInterface.sequelize.query(
        'SELECT id FROM ServiceRequests WHERE ticketNumber = :tn',
        { replacements: { tn: item.ticketNumber }, type: queryInterface.sequelize.QueryTypes.SELECT }
      );
      const requestId = inserted.id;

      await queryInterface.bulkInsert('RequestHistory', [
        {
          requestId,
          changedBy: employeeId,
          oldStatus: null,
          newStatus: 'OPEN',
          oldPriority: null,
          newPriority: item.priority,
          changeReason: 'Sample test request created',
          createdAt: now,
        },
      ]);

      if (item.comments && item.comments.length > 0) {
        await queryInterface.bulkInsert(
          'Comments',
          item.comments.map((c) => ({
            requestId,
            userId: userMap[c.authorEmail] || employeeId,
            message: c.message,
            isInternal: Boolean(c.isInternal),
            createdAt: now,
            updatedAt: now,
          }))
        );
      }

      if (item.isEscalated) {
        await queryInterface.bulkInsert('Escalations', [
          {
            requestId,
            escalatedBy: null,
            escalationLevel: item.escalationLevel || 1,
            reason: 'Resolution SLA breached (sample data)',
            previousPriority: item.priority,
            newPriority: item.priority,
            createdAt: now,
          },
        ]);
      }

      if (item.feedback) {
        await queryInterface.bulkInsert('Feedback', [
          {
            requestId,
            employeeId,
            rating: item.feedback.rating,
            comments: item.feedback.comments,
            createdAt: now,
          },
        ]);
      }
    }
  },

  async down(queryInterface) {
    await queryInterface.sequelize.query("DELETE FROM ServiceRequests WHERE ticketNumber LIKE 'SD-2026-100%'");
  },
};
