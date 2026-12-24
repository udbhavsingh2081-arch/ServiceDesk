require('dotenv').config();
const path = require('path');
const express = require('express');
const ejsMate = require('ejs-mate');
const sessionMiddleware = require('./config/session');
const flash = require('connect-flash');
const helmet = require('helmet');
const methodOverride = require('method-override');

const { sequelize } = require('./models');
const { csrfProtection, attachCsrfToken } = require('./middleware/csrf');
const notFound = require('./middleware/notFound');
const errorHandler = require('./middleware/errorHandler');
const notificationService = require('./services/notificationService');
const { startSlaMonitorJob } = require('./jobs/slaMonitorJob');

const authRoutes = require('./routes/authRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');
const requestRoutes = require('./routes/requestRoutes');
const adminRoutes = require('./routes/adminRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const apiRoutes = require('./routes/api');

const app = express();
app.set('trust proxy', 1);

// View engine
app.engine('ejs', ejsMate);
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Security headers (allow Bootstrap CDN)
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", 'https://cdn.jsdelivr.net'],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://cdn.jsdelivr.net'],
        fontSrc: ["'self'", 'https://cdn.jsdelivr.net'],
        imgSrc: ["'self'", 'data:'],
      },
    },
  })
);

app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(methodOverride('_method'));
app.use(express.static(path.join(__dirname, 'public')));

app.use(sessionMiddleware);
app.use(flash());

// View helper locals
app.use(async (req, res, next) => {
  res.locals.currentUser = null;
  res.locals.flashSuccess = req.flash('success');
  res.locals.flashError = req.flash('error');
  res.locals.unreadNotifications = 0;

  res.locals.priorityColor = (priority) => {
    const map = { LOW: 'secondary', MEDIUM: 'info', HIGH: 'warning', CRITICAL: 'danger' };
    return map[priority] || 'secondary';
  };
  res.locals.statusColor = (status) => {
    const map = {
      OPEN: 'primary',
      ASSIGNED: 'info',
      IN_PROGRESS: 'warning',
      PENDING_EMPLOYEE: 'secondary',
      RESOLVED: 'success',
      CLOSED: 'dark',
      REOPENED: 'danger',
      CANCELLED: 'light text-dark',
    };
    return map[status] || 'secondary';
  };

  if (req.session && req.session.userId) {
    try {
      res.locals.unreadNotifications = await notificationService.getUnreadCount(req.session.userId);
    } catch (_e) {
      res.locals.unreadNotifications = 0;
    }
  }
  next();
});

// JSON REST APIs (session-authenticated, SameSite=lax)
app.use('/api', apiRoutes);

// CSRF protection for browser form submissions
app.use(csrfProtection);
app.use(attachCsrfToken);

app.get('/', (req, res) => {
  if (req.session && req.session.userId) {
    return res.redirect('/dashboard');
  }
  return res.redirect('/auth/login');
});

app.use('/auth', authRoutes);
app.use('/dashboard', dashboardRoutes);
app.use('/requests', requestRoutes);
app.use('/admin', adminRoutes);
app.use('/notifications', notificationRoutes);

app.use(notFound);
app.use(errorHandler);

const PORT = Number(process.env.PORT) || 3000;

async function startServer() {
  try {
    await sequelize.authenticate();
    console.log('MySQL connection established successfully.');

    if (process.env.NODE_ENV !== 'test' && !process.env.VERCEL) {
      startSlaMonitorJob();
    }

    app.listen(PORT, () => {
      console.log(`ServiceDesk running at http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('Unable to start ServiceDesk:', err.message);
    process.exit(1);
  }
}

if (require.main === module) {
  startServer();
}

module.exports = app;
