require('dotenv').config();

const useSsl = process.env.DB_SSL === 'true';

const common = {
  username: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'servicedesk_db',
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT) || 3306,
  dialect: 'mysql',
  timezone: '+00:00',
  logging: false,
  dialectOptions: useSsl
    ? {
        ssl: {
          require: true,
          rejectUnauthorized: false,
        },
        allowPublicKeyRetrieval: true,
      }
    : {
        allowPublicKeyRetrieval: true,
      },
};

module.exports = {
  development: {
    ...common,
  },
  test: {
    ...common,
    database: process.env.DB_TEST_NAME || 'servicedesk_test_db',
  },
  production: {
    ...common,
    pool: {
      max: 10,
      min: 0,
      acquire: 30000,
      idle: 10000,
    },
  },
};
