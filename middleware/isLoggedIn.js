const { User } = require('../models');

function isApiRequest(req) {
  return req.originalUrl.startsWith('/api/') || req.xhr || (req.headers.accept && req.headers.accept.includes('application/json'));
}

async function isLoggedIn(req, res, next) {
  try {
    if (!req.session || !req.session.userId) {
      if (isApiRequest(req)) {
        return res.status(401).json({ success: false, message: 'Authentication required' });
      }
      req.flash('error', 'Please log in to continue.');
      return res.redirect('/auth/login');
    }

    const user = await User.findByPk(req.session.userId, {
      attributes: ['id', 'name', 'email', 'role', 'employeeCode', 'departmentId', 'phone', 'designation', 'isActive'],
    });

    if (!user || !user.isActive) {
      req.session.destroy(() => {});
      if (isApiRequest(req)) {
        return res.status(401).json({ success: false, message: 'Account is inactive or no longer exists' });
      }
      return res.redirect('/auth/login');
    }

    req.user = user;
    res.locals.currentUser = user;
    return next();
  } catch (err) {
    return next(err);
  }
}

module.exports = isLoggedIn;
module.exports.isApiRequest = isApiRequest;
