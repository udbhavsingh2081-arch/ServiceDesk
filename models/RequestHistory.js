const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const RequestHistory = sequelize.define(
  'RequestHistory',
  {
    id: {
      type: DataTypes.INTEGER.UNSIGNED,
      autoIncrement: true,
      primaryKey: true,
    },
    requestId: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
    },
    changedBy: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: true,
    },
    oldStatus: {
      type: DataTypes.STRING(40),
      allowNull: true,
    },
    newStatus: {
      type: DataTypes.STRING(40),
      allowNull: true,
    },
    oldPriority: {
      type: DataTypes.STRING(20),
      allowNull: true,
    },
    newPriority: {
      type: DataTypes.STRING(20),
      allowNull: true,
    },
    oldAssignedAgentId: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: true,
    },
    newAssignedAgentId: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: true,
    },
    changeReason: {
      type: DataTypes.STRING(500),
      allowNull: true,
    },
  },
  {
    tableName: 'RequestHistory',
    timestamps: true,
    updatedAt: false,
  }
);

module.exports = RequestHistory;
