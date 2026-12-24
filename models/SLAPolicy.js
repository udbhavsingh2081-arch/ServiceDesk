const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const SLAPolicy = sequelize.define(
  'SLAPolicy',
  {
    id: {
      type: DataTypes.INTEGER.UNSIGNED,
      autoIncrement: true,
      primaryKey: true,
    },
    name: {
      type: DataTypes.STRING(120),
      allowNull: false,
    },
    priority: {
      type: DataTypes.ENUM('LOW', 'MEDIUM', 'HIGH', 'CRITICAL'),
      allowNull: false,
    },
    departmentId: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: true,
    },
    firstResponseMinutes: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
    },
    resolutionMinutes: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
    },
    warningThresholdPercent: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
      defaultValue: 20,
    },
    pauseOnPendingEmployee: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    },
    isActive: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: true,
    },
  },
  {
    tableName: 'SLAPolicies',
    timestamps: true,
  }
);

module.exports = SLAPolicy;
