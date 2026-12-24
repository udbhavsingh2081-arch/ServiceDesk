const session = require('express-session');
const SequelizeStore = require('connect-session-sequelize')(session.Store);
const sequelize = require('./database');

const isProduction = process.env.NODE_ENV === 'production';

const store = new SequelizeStore({
  db: sequelize,
  tableName: 'Sessions',
  checkExpirationInterval: 15 * 60 * 1000,
  expiration: 8 * 60 * 60 * 1000,
});

// Ensure Sessions table exists
store.sync().catch((err) => {
  console.error('[SessionStore] Failed to sync Sessions table:', err.message);
});

const sessionConfig = {
  name: 'servicedesk.sid',
  secret: process.env.SESSION_SECRET || 'dev_servicedesk_secret_change_me',
  store,
  resave: false,
  saveUninitialized: false,
  proxy: true,
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    secure: isProduction && process.env.COOKIE_SECURE === 'true',
    maxAge: 1000 * 60 * 60 * 8,
  },
};

module.exports = session(sessionConfig);
