'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('Attachments', {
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
        onDelete: 'CASCADE',
      },
      uploadedBy: {
        type: Sequelize.INTEGER.UNSIGNED,
        allowNull: false,
        references: {
          model: 'Users',
          key: 'id',
        },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      originalFileName: {
        type: Sequelize.STRING(255),
        allowNull: false,
      },
      storedFileName: {
        type: Sequelize.STRING(255),
        allowNull: false,
        unique: true,
      },
      filePath: {
        type: Sequelize.STRING(500),
        allowNull: false,
      },
      mimeType: {
        type: Sequelize.STRING(120),
        allowNull: false,
      },
      fileSize: {
        type: Sequelize.INTEGER.UNSIGNED,
        allowNull: false,
      },
      createdAt: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
    });

    await queryInterface.addIndex('Attachments', ['requestId']);
  },

  async down(queryInterface) {
    await queryInterface.dropTable('Attachments');
  },
};
