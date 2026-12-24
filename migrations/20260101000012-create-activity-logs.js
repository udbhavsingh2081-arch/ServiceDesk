'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('ActivityLogs', {
      id: {
        type: Sequelize.INTEGER.UNSIGNED,
        autoIncrement: true,
        primaryKey: true,
      },
      userId: {
        type: Sequelize.INTEGER.UNSIGNED,
        allowNull: true,
        references: {
          model: 'Users',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      action: {
        type: Sequelize.STRING(80),
        allowNull: false,
      },
      entityType: {
        type: Sequelize.STRING(60),
        allowNull: false,
      },
      entityId: {
        type: Sequelize.INTEGER.UNSIGNED,
        allowNull: true,
      },
      description: {
        type: Sequelize.STRING(500),
        allowNull: false,
      },
      ipAddress: {
        type: Sequelize.STRING(64),
        allowNull: true,
      },
      createdAt: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
    });

    await queryInterface.addIndex('ActivityLogs', ['entityType', 'entityId']);
    await queryInterface.addIndex('ActivityLogs', ['userId', 'createdAt']);
  },

  async down(queryInterface) {
    await queryInterface.dropTable('ActivityLogs');
  },
};
