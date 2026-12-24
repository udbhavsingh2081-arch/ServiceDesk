const { csrfSync } = require('csrf-sync');

const { generateToken, csrfSynchronisedProtection } = csrfSync({
  getTokenFromRequest: (req) => {
    if (req.body && req.body._csrf) return req.body._csrf;
    if (req.query && req.query._csrf) return req.query._csrf;
    if (req.headers['x-csrf-token']) return req.headers['x-csrf-token'];
    return null;
  },
});

function attachCsrfToken(req, res, next) {
  res.locals.csrfToken = generateToken(req);
  next();
}

module.exports = {
  csrfProtection: csrfSynchronisedProtection,
  attachCsrfToken,
};
