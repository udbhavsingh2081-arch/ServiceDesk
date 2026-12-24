const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const ServiceRequest = sequelize.define(
  'ServiceRequest',
  {
    id: {
      type: DataTypes.INTEGER.UNSIGNED,
      autoIncrement: true,
      primaryKey: true,
    },
    ticketNumber: {
      type: DataTypes.STRING(30),
      allowNull: false,
      unique: true,
    },
    employeeId: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
    },
    departmentId: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
    },
    categoryId: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
    },
    assignedAgentId: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: true,
    },
    subject: {
      type: DataTypes.STRING(200),
      allowNull: false,
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
    priority: {
      type: DataTypes.ENUM('LOW', 'MEDIUM', 'HIGH', 'CRITICAL'),
      allowNull: false,
      defaultValue: 'MEDIUM',
    },
    status: {
      type: DataTypes.ENUM(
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
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: true,
    },
    responseDeadline: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    resolutionDeadline: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    firstResponseAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    resolvedAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    closedAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    slaPausedAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },
    slaPausedMinutes: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
      defaultValue: 0,
    },
    responseSlaStatus: {
      type: DataTypes.ENUM('PENDING', 'MET', 'BREACHED', 'STOPPED'),
      allowNull: false,
      defaultValue: 'PENDING',
    },
    resolutionSlaStatus: {
      type: DataTypes.ENUM('ON_TRACK', 'WARNING', 'PAUSED', 'MET', 'BREACHED', 'STOPPED'),
      allowNull: false,
      defaultValue: 'ON_TRACK',
    },
    resolutionNotes: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
    isEscalated: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },
    escalationLevel: {
      type: DataTypes.INTEGER.UNSIGNED,
      allowNull: false,
      defaultValue: 0,
    },
  },
  {
    tableName: 'ServiceRequests',
    timestamps: true,
  }
);

module.exports = ServiceRequest;
