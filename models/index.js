const sequelize = require('../config/database');
const User = require('./User');
const Department = require('./Department');
const Category = require('./Category');
const SLAPolicy = require('./SLAPolicy');
const ServiceRequest = require('./ServiceRequest');
const Comment = require('./Comment');
const Attachment = require('./Attachment');
const RequestHistory = require('./RequestHistory');
const Escalation = require('./Escalation');
const Notification = require('./Notification');
const Feedback = require('./Feedback');
const ActivityLog = require('./ActivityLog');

// Department <-> User
Department.hasMany(User, { foreignKey: 'departmentId', as: 'members', onDelete: 'SET NULL' });
User.belongsTo(Department, { foreignKey: 'departmentId', as: 'department' });

Department.belongsTo(User, { foreignKey: 'managerId', as: 'manager' });

// Department <-> Category
Department.hasMany(Category, { foreignKey: 'departmentId', as: 'categories', onDelete: 'RESTRICT' });
Category.belongsTo(Department, { foreignKey: 'departmentId', as: 'department' });

// Department <-> SLAPolicy
Department.hasMany(SLAPolicy, { foreignKey: 'departmentId', as: 'slaPolicies', onDelete: 'SET NULL' });
SLAPolicy.belongsTo(Department, { foreignKey: 'departmentId', as: 'department' });

// Department <-> ServiceRequest
Department.hasMany(ServiceRequest, { foreignKey: 'departmentId', as: 'requests', onDelete: 'RESTRICT' });
ServiceRequest.belongsTo(Department, { foreignKey: 'departmentId', as: 'department' });

// Category <-> ServiceRequest
Category.hasMany(ServiceRequest, { foreignKey: 'categoryId', as: 'requests', onDelete: 'RESTRICT' });
ServiceRequest.belongsTo(Category, { foreignKey: 'categoryId', as: 'category' });

// User <-> ServiceRequest (Employee & Assigned Agent)
User.hasMany(ServiceRequest, { foreignKey: 'employeeId', as: 'submittedRequests', onDelete: 'RESTRICT' });
ServiceRequest.belongsTo(User, { foreignKey: 'employeeId', as: 'employee' });

User.hasMany(ServiceRequest, { foreignKey: 'assignedAgentId', as: 'assignedRequests', onDelete: 'SET NULL' });
ServiceRequest.belongsTo(User, { foreignKey: 'assignedAgentId', as: 'assignedAgent' });

// SLAPolicy <-> ServiceRequest
SLAPolicy.hasMany(ServiceRequest, { foreignKey: 'slaPolicyId', as: 'requests', onDelete: 'SET NULL' });
ServiceRequest.belongsTo(SLAPolicy, { foreignKey: 'slaPolicyId', as: 'slaPolicy' });

// ServiceRequest <-> Comment
ServiceRequest.hasMany(Comment, { foreignKey: 'requestId', as: 'comments', onDelete: 'CASCADE' });
Comment.belongsTo(ServiceRequest, { foreignKey: 'requestId', as: 'request' });
User.hasMany(Comment, { foreignKey: 'userId', as: 'comments', onDelete: 'RESTRICT' });
Comment.belongsTo(User, { foreignKey: 'userId', as: 'author' });

// ServiceRequest <-> Attachment
ServiceRequest.hasMany(Attachment, { foreignKey: 'requestId', as: 'attachments', onDelete: 'CASCADE' });
Attachment.belongsTo(ServiceRequest, { foreignKey: 'requestId', as: 'request' });
User.hasMany(Attachment, { foreignKey: 'uploadedBy', as: 'uploadedAttachments', onDelete: 'RESTRICT' });
Attachment.belongsTo(User, { foreignKey: 'uploadedBy', as: 'uploader' });

// ServiceRequest <-> RequestHistory
ServiceRequest.hasMany(RequestHistory, { foreignKey: 'requestId', as: 'history', onDelete: 'RESTRICT' });
RequestHistory.belongsTo(ServiceRequest, { foreignKey: 'requestId', as: 'request' });
RequestHistory.belongsTo(User, { foreignKey: 'changedBy', as: 'actor' });

// ServiceRequest <-> Escalation
ServiceRequest.hasMany(Escalation, { foreignKey: 'requestId', as: 'escalations', onDelete: 'RESTRICT' });
Escalation.belongsTo(ServiceRequest, { foreignKey: 'requestId', as: 'request' });
Escalation.belongsTo(User, { foreignKey: 'escalatedBy', as: 'actor' });

// User / ServiceRequest <-> Notification
User.hasMany(Notification, { foreignKey: 'userId', as: 'notifications', onDelete: 'CASCADE' });
Notification.belongsTo(User, { foreignKey: 'userId', as: 'user' });
ServiceRequest.hasMany(Notification, { foreignKey: 'requestId', as: 'notifications', onDelete: 'CASCADE' });
Notification.belongsTo(ServiceRequest, { foreignKey: 'requestId', as: 'request' });

// ServiceRequest <-> Feedback
ServiceRequest.hasOne(Feedback, { foreignKey: 'requestId', as: 'feedback', onDelete: 'RESTRICT' });
Feedback.belongsTo(ServiceRequest, { foreignKey: 'requestId', as: 'request' });
User.hasMany(Feedback, { foreignKey: 'employeeId', as: 'feedbacks', onDelete: 'RESTRICT' });
Feedback.belongsTo(User, { foreignKey: 'employeeId', as: 'employee' });

// User <-> ActivityLog
User.hasMany(ActivityLog, { foreignKey: 'userId', as: 'activityLogs', onDelete: 'SET NULL' });
ActivityLog.belongsTo(User, { foreignKey: 'userId', as: 'actor' });

module.exports = {
  sequelize,
  User,
  Department,
  Category,
  SLAPolicy,
  ServiceRequest,
  Comment,
  Attachment,
  RequestHistory,
  Escalation,
  Notification,
  Feedback,
  ActivityLog,
};
