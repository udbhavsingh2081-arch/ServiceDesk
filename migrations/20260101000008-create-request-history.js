'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('RequestHistory', {
      id: {
        type: Sequelize.INTEGER.UNSIGNED,
        autoIncrement: true,
        primaryKey: true,
      },
      requestId: {
        type: Sequelize.INTEGER.UNSIGNED,
        allowNull: false,
        references: {
          model: 'ServiceRequests',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      changedBy: {
        type: Sequelize.INTEGER.UNSIGNED,
        allowNull: true,
        references: {
          model: 'Users',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      oldStatus: {
        type: Sequelize.STRING(40),
        allowNull: true,
      },
      newStatus: {
        type: Sequelize.STRING(40),
        allowNull: true,
      },
      oldPriority: {
        type: Sequelize.STRING(20),
        allowNull: true,
      },
      newPriority: {
        type: Sequelize.STRING(20),
        allowNull: true,
      },
      oldAssignedAgentId: {
        type: Sequelize.INTEGER.UNSIGNED,
        allowNull: true,
      },
      newAssignedAgentId: {
        type: Sequelize.INTEGER.UNSIGNED,
        allowNull: true,
      },
      changeReason: {
        type: Sequelize.STRING(500),
        allowNull: true,
      },
      createdAt: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
    });

    await queryInterface.addIndex('RequestHistory', ['requestId', 'createdAt']);
  },

  async down(queryInterface) {
    await queryInterface.dropTable('RequestHistory');
  },
};
