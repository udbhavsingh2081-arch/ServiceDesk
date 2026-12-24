const { isApiRequest } = require('./isLoggedIn');

function forbid(req, res, message = 'You do not have permission to perform this action.') {
  if (isApiRequest(req)) {
    return res.status(403).json({ success: false, message });
  }
  return res.status(403).render('errors/403', { title: 'Access Denied', message });
}

function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return isApiRequest(req)
        ? res.status(401).json({ success: false, message: 'Authentication required' })
        : res.redirect('/auth/login');
    }
    if (!allowedRoles.includes(req.user.role)) {
      return forbid(req, res);
    }
    return next();
  };
}

const isEmployee = requireRole('employee');
const isAgent = requireRole('agent');
const isManager = requireRole('manager');
const isAdmin = requireRole('admin');

function checkDepartmentAccess(req, res, next) {
  if (!req.user) {
    return isApiRequest(req)
      ? res.status(401).json({ success: false, message: 'Authentication required' })
      : res.redirect('/auth/login');
  }

  if (req.user.role === 'admin') {
    return next();
  }

  const targetDeptId = Number(req.params.departmentId || req.params.id || req.body.departmentId || req.query.departmentId);
  if (['agent', 'manager'].includes(req.user.role)) {
    if (!req.user.departmentId) {
      return forbid(req, res, 'No department assigned to your account.');
    }
    if (targetDeptId && Number(req.user.departmentId) !== targetDeptId) {
      return forbid(req, res, 'You can only access your own department.');
    }
    return next();
  }

  return forbid(req, res);
}

function canAccessRequest(user, request) {
  if (!user || !request) return false;
  if (user.role === 'admin') return true;
  if (user.role === 'employee') return Number(request.employeeId) === Number(user.id);
  if (user.role === 'manager') return Number(request.departmentId) === Number(user.departmentId);
  if (user.role === 'agent') {
    if (Number(request.departmentId) !== Number(user.departmentId)) return false;
    return Number(request.assignedAgentId) === Number(user.id) || request.assignedAgentId === null;
  }
  return false;
}

module.exports = {
  requireRole,
  isEmployee,
  isAgent,
  isManager,
  isAdmin,
  checkDepartmentAccess,
  canAccessRequest,
  forbid,
};
