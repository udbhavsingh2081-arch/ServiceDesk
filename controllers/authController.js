const bcrypt = require('bcryptjs');
const { User } = require('../models');
const { logActivity } = require('../services/activityLogService');

function showLogin(req, res) {
  if (req.session && req.session.userId) {
    return res.redirect('/dashboard');
  }
  return res.render('auth/login', { title: 'Sign In' });
}

async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ where: { email } });

    if (!user) {
      req.flash('error', 'Invalid email or password.');
      return res.redirect('/auth/login');
    }

    if (!user.isActive) {
      req.flash('error', 'Your account is deactivated. Contact your administrator.');
      return res.redirect('/auth/login');
    }

    const match = await bcrypt.compare(password, user.password);
    if (!match) {
      req.flash('error', 'Invalid email or password.');
      return res.redirect('/auth/login');
    }

    req.session.regenerate(async (err) => {
      if (err) return next(err);
      req.session.userId = user.id;
      await logActivity({
        userId: user.id,
        action: 'LOGIN',
        entityType: 'User',
        entityId: user.id,
        description: `${user.email} logged in`,
        ipAddress: req.ip,
      });
      req.flash('success', `Welcome back, ${user.name}!`);
      req.session.save((saveErr) => {
        if (saveErr) return next(saveErr);
        return res.redirect('/dashboard');
      });
    });
  } catch (err) {
    return next(err);
  }
}

function showRegister(req, res) {
  if (req.session && req.session.userId) {
    return res.redirect('/dashboard');
  }
  return res.render('auth/register', { title: 'Employee Registration' });
}

async function register(req, res, next) {
  try {
    const { name, email, password, employeeCode, phone, designation } = req.body;
    const existing = await User.findOne({ where: { email } });
    if (existing) {
      req.flash('error', 'An account with this email already exists.');
      return res.redirect('/auth/register');
    }

    if (employeeCode) {
      const codeExists = await User.findOne({ where: { employeeCode } });
      if (codeExists) {
        req.flash('error', 'Employee code is already in use.');
        return res.redirect('/auth/register');
      }
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    // Public registration always creates an employee
    const user = await User.create({
      name,
      email,
      password: hashedPassword,
      role: 'employee',
      employeeCode: employeeCode || null,
      phone: phone || null,
      designation: designation || null,
      isActive: true,
    });

    await logActivity({
      userId: user.id,
      action: 'REGISTER',
      entityType: 'User',
      entityId: user.id,
      description: `Employee registered: ${user.email}`,
      ipAddress: req.ip,
    });

    req.flash('success', 'Registration successful! Please sign in.');
    return res.redirect('/auth/login');
  } catch (err) {
    return next(err);
  }
}

async function logout(req, res, next) {
  try {
    const userId = req.session ? req.session.userId : null;
    if (userId) {
      await logActivity({
        userId,
        action: 'LOGOUT',
        entityType: 'User',
        entityId: userId,
        description: 'User logged out',
        ipAddress: req.ip,
      });
    }
    req.session.destroy((err) => {
      if (err) return next(err);
      res.clearCookie('servicedesk.sid');
      return res.redirect('/auth/login');
    });
  } catch (err) {
    return next(err);
  }
}

function showProfile(req, res) {
  return res.render('auth/profile', { title: 'My Profile' });
}

async function updateProfile(req, res, next) {
  try {
    const { name, phone, designation } = req.body;
    await req.user.update({
      name,
      phone: phone || null,
      designation: designation || null,
    });
    req.flash('success', 'Profile updated successfully.');
    return res.redirect('/auth/profile');
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  showLogin,
  login,
  showRegister,
  register,
  logout,
  showProfile,
  updateProfile,
};
