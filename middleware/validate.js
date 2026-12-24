const { isApiRequest } = require('./isLoggedIn');

function validate(schema, property = 'body') {
  return (req, res, next) => {
    const { error, value } = schema.validate(req[property], {
      abortEarly: false,
      stripUnknown: true,
    });

    if (!error) {
      req[property] = value;
      return next();
    }

    const details = error.details.map((d) => d.message.replace(/"/g, ''));
    const message = details.join('; ');

    if (isApiRequest(req)) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: details,
      });
    }

    req.flash('error', message);
    const backUrl = req.get('Referrer') || '/';
    return res.redirect(backUrl);
  };
}

module.exports = validate;
