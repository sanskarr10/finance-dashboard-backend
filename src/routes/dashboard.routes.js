const express = require('express');
const router = express.Router();
const DashboardController = require('../controllers/dashboard.controller');
const { authenticate, requireRole } = require('../middleware/auth');
const { validate, dashboardQuerySchema } = require('../middleware/validate');

router.use(authenticate);

// All roles can see the dashboard
router.get('/overview',    validate(dashboardQuerySchema, 'query'), DashboardController.overview);
router.get('/summary',     validate(dashboardQuerySchema, 'query'), DashboardController.summary);
router.get('/recent',      DashboardController.recentActivity);

// Analyst+ can see detailed breakdowns
router.get('/categories',  requireRole('analyst'), validate(dashboardQuerySchema, 'query'), DashboardController.categoryBreakdown);
router.get('/trends/monthly', requireRole('analyst'), validate(dashboardQuerySchema, 'query'), DashboardController.monthlyTrends);
router.get('/trends/weekly',  requireRole('analyst'), DashboardController.weeklyTrends);

module.exports = router;
