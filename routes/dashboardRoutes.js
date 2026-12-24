const express = require('express');
const dashboardController = require('../controllers/dashboardController');
const isLoggedIn = require('../middleware/isLoggedIn');
const { isEmployee, isAgent, isManager, isAdmin } = require('../middleware/roles');

const router = express.Router();

router.use(isLoggedIn);

router.get('/', dashboardController.redirectByRole);
router.get('/employee', isEmployee, dashboardController.employeeDashboard);
router.get('/agent', isAgent, dashboardController.agentDashboard);
router.get('/manager', isManager, dashboardController.managerDashboard);
router.get('/admin', isAdmin, dashboardController.adminDashboard);

module.exports = router;
