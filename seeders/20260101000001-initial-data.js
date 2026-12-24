'use strict';

const bcrypt = require('bcryptjs');

module.exports = {
  async up(queryInterface) {
    const existingDepts = await queryInterface.sequelize.query(
      'SELECT COUNT(*) AS count FROM Departments',
      { type: queryInterface.sequelize.QueryTypes.SELECT }
    );
    if (existingDepts[0].count > 0) {
      return;
    }

    const now = new Date();
    await queryInterface.bulkInsert('Departments', [
      { name: 'IT', description: 'Information Technology & Systems Support', isActive: true, createdAt: now, updatedAt: now },
      { name: 'HR', description: 'Human Resources & Employee Services', isActive: true, createdAt: now, updatedAt: now },
      { name: 'Facilities', description: 'Office Infrastructure, Maintenance & Utilities', isActive: true, createdAt: now, updatedAt: now },
    ]);

    const depts = await queryInterface.sequelize.query('SELECT id, name FROM Departments', {
      type: queryInterface.sequelize.QueryTypes.SELECT,
    });
    const deptMap = Object.fromEntries(depts.map((d) => [d.name, d.id]));

    const categories = [
      // IT
      { departmentId: deptMap.IT, name: 'Hardware', description: 'Laptops, monitors, peripherals' },
      { departmentId: deptMap.IT, name: 'Software', description: 'Software installation and licenses' },
      { departmentId: deptMap.IT, name: 'Network', description: 'VPN, Wi-Fi, connectivity issues' },
      { departmentId: deptMap.IT, name: 'Email', description: 'Corporate email and calendar issues' },
      { departmentId: deptMap.IT, name: 'Account Access', description: 'Password resets and permissions' },
      // HR
      { departmentId: deptMap.HR, name: 'Salary', description: 'Payroll and compensation queries' },
      { departmentId: deptMap.HR, name: 'Leave', description: 'Leave balance and approval queries' },
      { departmentId: deptMap.HR, name: 'Employee Documents', description: 'Letters, certificates, ID cards' },
      { departmentId: deptMap.HR, name: 'Benefits', description: 'Insurance and employee benefits' },
      { departmentId: deptMap.HR, name: 'Recruitment Queries', description: 'Internal referrals and hiring' },
      // Facilities
      { departmentId: deptMap.Facilities, name: 'Electricity', description: 'Power outlets, lighting, UPS' },
      { departmentId: deptMap.Facilities, name: 'Air Conditioning', description: 'HVAC and temperature control' },
      { departmentId: deptMap.Facilities, name: 'Furniture', description: 'Desks, chairs, workstations' },
      { departmentId: deptMap.Facilities, name: 'Maintenance', description: 'Repairs and building upkeep' },
      { departmentId: deptMap.Facilities, name: 'Cleaning', description: 'Housekeeping and sanitation' },
    ].map((c) => ({ ...c, isActive: true, createdAt: now, updatedAt: now }));

    await queryInterface.bulkInsert('Categories', categories);

    await queryInterface.bulkInsert('SLAPolicies', [
      {
        name: 'Default Low Priority SLA',
        priority: 'LOW',
        departmentId: null,
        firstResponseMinutes: 8 * 60,
        resolutionMinutes: 27 * 60, // 3 business days (9h/day)
        warningThresholdPercent: 20,
        pauseOnPendingEmployee: true,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        name: 'Default Medium Priority SLA',
        priority: 'MEDIUM',
        departmentId: null,
        firstResponseMinutes: 4 * 60,
        resolutionMinutes: 18 * 60, // 2 business days (9h/day)
        warningThresholdPercent: 20,
        pauseOnPendingEmployee: true,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        name: 'Default High Priority SLA',
        priority: 'HIGH',
        departmentId: null,
        firstResponseMinutes: 60,
        resolutionMinutes: 8 * 60,
        warningThresholdPercent: 20,
        pauseOnPendingEmployee: true,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        name: 'Default Critical Priority SLA',
        priority: 'CRITICAL',
        departmentId: null,
        firstResponseMinutes: 15,
        resolutionMinutes: 4 * 60,
        warningThresholdPercent: 20,
        pauseOnPendingEmployee: true,
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
    ]);

    const hashedPassword = await bcrypt.hash('Password@123', 10);
    await queryInterface.bulkInsert('Users', [
      {
        name: 'System Admin',
        email: 'admin@servicedesk.local',
        password: hashedPassword,
        role: 'admin',
        employeeCode: 'EMP-0001',
        departmentId: null,
        designation: 'System Administrator',
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        name: 'IT Manager',
        email: 'it.manager@servicedesk.local',
        password: hashedPassword,
        role: 'manager',
        employeeCode: 'EMP-0002',
        departmentId: deptMap.IT,
        designation: 'IT Support Manager',
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        name: 'HR Manager',
        email: 'hr.manager@servicedesk.local',
        password: hashedPassword,
        role: 'manager',
        employeeCode: 'EMP-0003',
        departmentId: deptMap.HR,
        designation: 'HR Operations Manager',
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        name: 'Facilities Manager',
        email: 'facilities.manager@servicedesk.local',
        password: hashedPassword,
        role: 'manager',
        employeeCode: 'EMP-0004',
        departmentId: deptMap.Facilities,
        designation: 'Facilities Manager',
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        name: 'IT Support Agent',
        email: 'it.agent@servicedesk.local',
        password: hashedPassword,
        role: 'agent',
        employeeCode: 'EMP-0005',
        departmentId: deptMap.IT,
        designation: 'IT Support Engineer',
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        name: 'HR Support Agent',
        email: 'hr.agent@servicedesk.local',
        password: hashedPassword,
        role: 'agent',
        employeeCode: 'EMP-0006',
        departmentId: deptMap.HR,
        designation: 'HR Specialist',
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        name: 'Facilities Agent',
        email: 'facilities.agent@servicedesk.local',
        password: hashedPassword,
        role: 'agent',
        employeeCode: 'EMP-0007',
        departmentId: deptMap.Facilities,
        designation: 'Facilities Technician',
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
      {
        name: 'Demo Employee',
        email: 'employee@servicedesk.local',
        password: hashedPassword,
        role: 'employee',
        employeeCode: 'EMP-0008',
        departmentId: null,
        designation: 'Software Engineer',
        isActive: true,
        createdAt: now,
        updatedAt: now,
      },
    ]);

    const managers = await queryInterface.sequelize.query(
      "SELECT id, departmentId FROM Users WHERE role = 'manager'",
      { type: queryInterface.sequelize.QueryTypes.SELECT }
    );
    for (const m of managers) {
      if (m.departmentId) {
        await queryInterface.sequelize.query(
          'UPDATE Departments SET managerId = :managerId WHERE id = :deptId',
          { replacements: { managerId: m.id, deptId: m.departmentId } }
        );
      }
    }
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('Users', null, {});
    await queryInterface.bulkDelete('SLAPolicies', null, {});
    await queryInterface.bulkDelete('Categories', null, {});
    await queryInterface.bulkDelete('Departments', null, {});
  },
};
