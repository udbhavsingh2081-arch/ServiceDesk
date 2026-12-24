const bcrypt = require('bcryptjs');
const { User } = require('../../models');
const { logActivity } = require('../../services/activityLogService');

async function register(req, res, next) {
  try {
    const { name, email, password, employeeCode, phone, designation } = req.body;
    const existing = await User.findOne({ where: { email } });
    if (existing) {
      return res.status(409).json({ success: false, message: 'Email already registered' });
    }
    if (employeeCode) {
      const codeExists = await User.findOne({ where: { employeeCode } });
      if (codeExists) {
        return res.status(409).json({ success: false, message: 'Employee code already in use' });
      }
    }

    const hashedPassword = await bcrypt.hash(password, 10);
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
      action: 'API_REGISTER',
      entityType: 'User',
      entityId: user.id,
      description: `Employee registered via API: ${user.email}`,
      ipAddress: req.ip,
    });

    return res.status(201).json({
      success: true,
      message: 'Employee registered successfully',
      data: { id: user.id, name: user.name, email: user.email, role: user.role },
    });
  } catch (err) {
    return next(err);
  }
}

async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ where: { email } });
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ success: false, message: 'Invalid email or password' });
    }
    if (!user.isActive) {
      return res.status(403).json({ success: false, message: 'Account is deactivated' });
    }

    req.session.regenerate(async (err) => {
      if (err) return next(err);
      req.session.userId = user.id;
      await logActivity({
        userId: user.id,
        action: 'API_LOGIN',
        entityType: 'User',
        entityId: user.id,
        description: `${user.email} logged in via API`,
        ipAddress: req.ip,
      });
      return res.json({
        success: true,
        message: 'Logged in successfully',
        data: { id: user.id, name: user.name, email: user.email, role: user.role, departmentId: user.departmentId },
      });
    });
  } catch (err) {
    return next(err);
  }
}

async function logout(req, res, next) {
  req.session.destroy((err) => {
    if (err) return next(err);
    res.clearCookie('servicedesk.sid');
    return res.json({ success: true, message: 'Logged out successfully' });
  });
}

function me(req, res) {
  return res.json({ success: true, message: 'Authenticated user', data: req.user });
}

async function updateMe(req, res, next) {
  try {
    const { name, phone, designation } = req.body;
    await req.user.update({ name, phone: phone || null, designation: designation || null });
    return res.json({ success: true, message: 'Profile updated', data: req.user });
  } catch (err) {
    return next(err);
  }
}

module.exports = { register, login, logout, me, updateMe };
