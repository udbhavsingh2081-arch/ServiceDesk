const express = require('express');
const { rateLimit } = require('express-rate-limit');
const authController = require('../controllers/authController');
const isLoggedIn = require('../middleware/isLoggedIn');
const validate = require('../middleware/validate');
const { registerSchema, loginSchema, updateProfileSchema } = require('../validators/authValidator');

const router = express.Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  message: 'Too many authentication attempts. Please try again in 15 minutes.',
});

router.get('/login', authController.showLogin);
router.post('/login', authLimiter, validate(loginSchema), authController.login);

router.get('/register', authController.showRegister);
router.post('/register', authLimiter, validate(registerSchema), authController.register);

router.post('/logout', isLoggedIn, authController.logout);
router.get('/profile', isLoggedIn, authController.showProfile);
router.post('/profile', isLoggedIn, validate(updateProfileSchema), authController.updateProfile);

module.exports = router;
