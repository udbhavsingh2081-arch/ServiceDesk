'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('ServiceRequests', {
      id: {
        type: Sequelize.INTEGER.UNSIGNED,
        autoIncrement: true,
        primaryKey: true,
      },
      ticketNumber: {
        type: Sequelize.STRING(30),
        allowNull: false,
        unique: true,
      },
      employeeId: {
        type: Sequelize.INTEGER.UNSIGNED,
        allowNull: false,
        references: {
          model: 'Users',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      departmentId: {
        type: Sequelize.INTEGER.UNSIGNED,
        allowNull: false,
        references: {
          model: 'Departments',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      categoryId: {
        type: Sequelize.INTEGER.UNSIGNED,
        allowNull: false,
        references: {
          model: 'Categories',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      assignedAgentId: {
        type: Sequelize.INTEGER.UNSIGNED,
        allowNull: true,
        references: {
          model: 'Users',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      subject: {
        type: Sequelize.STRING(200),
        allowNull: false,
      },
      description: {
        type: Sequelize.TEXT,
        allowNull: false,
      },
      priority: {
        type: Sequelize.ENUM('LOW', 'MEDIUM', 'HIGH', 'CRITICAL'),
        allowNull: false,
        defaultValue: 'MEDIUM',
      },
      status: {
        type: Sequelize.ENUM(
          'OPEN',
          'ASSIGNED',
          'IN_PROGRESS',
          'PENDING_EMPLOYEE',
          'RESOLVED',
          'CLOSED',
          'REOPENED',
          'CANCELLED'
        ),
        allowNull: false,
        defaultValue: 'OPEN',
      },
      slaPolicyId: {
        type: Sequelize.INTEGER.UNSIGNED,
        allowNull: true,
        references: {
          model: 'SLAPolicies',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      responseDeadline: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      resolutionDeadline: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      firstResponseAt: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      resolvedAt: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      closedAt: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      slaPausedAt: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      slaPausedMinutes: {
        type: Sequelize.INTEGER.UNSIGNED,
        allowNull: false,
        defaultValue: 0,
      },
      responseSlaStatus: {
        type: Sequelize.ENUM('PENDING', 'MET', 'BREACHED', 'STOPPED'),
        allowNull: false,
        defaultValue: 'PENDING',
      },
      resolutionSlaStatus: {
        type: Sequelize.ENUM('ON_TRACK', 'WARNING', 'PAUSED', 'MET', 'BREACHED', 'STOPPED'),
        allowNull: false,
        defaultValue: 'ON_TRACK',
      },
      resolutionNotes: {
        type: Sequelize.TEXT,
        allowNull: true,
      },
      isEscalated: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      escalationLevel: {
        type: Sequelize.INTEGER.UNSIGNED,
        allowNull: false,
        defaultValue: 0,
      },
      createdAt: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
      updatedAt: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP'),
      },
    });

    await queryInterface.addIndex('ServiceRequests', ['employeeId']);
    await queryInterface.addIndex('ServiceRequests', ['departmentId', 'status']);
    await queryInterface.addIndex('ServiceRequests', ['assignedAgentId', 'status']);
    await queryInterface.addIndex('ServiceRequests', ['priority', 'status']);
    await queryInterface.addIndex('ServiceRequests', ['resolutionDeadline']);
  },

  async down(queryInterface) {
    await queryInterface.dropTable('ServiceRequests');
  },
};
