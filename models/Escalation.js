const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Escalation = sequelize.define(
  'Escalation',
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
    escalatedBy: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: true,
    },
    escalationLevel: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
      defaultValue: 1,
    },
    reason: {
      type: DataTypes.STRING(500),
      allowNull: false,
    },
    previousPriority: {
      type: DataTypes.STRING(20),
      allowNull: false,
    },
    newPriority: {
      type: DataTypes.STRING(20),
      allowNull: false,
    },
  },
  {
    tableName: 'Escalations',
    timestamps: true,
    updatedAt: false,
  }
);

module.exports = Escalation;
