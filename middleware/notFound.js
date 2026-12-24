const { isApiRequest } = require('./isLoggedIn');

function notFound(req, res, _next) {
  if (isApiRequest(req)) {
    return res.status(404).json({ success: false, message: 'Resource not found' });
  }
  return res.status(404).render('errors/404', {
    title: 'Page Not Found',
    message: 'The page you requested could not be found.',
  });
}

module.exports = notFound;
