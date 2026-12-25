const router = require('express').Router();

router.use('/auth', require('./authRoutes'));
router.use('/contests', require('./contestRoutes'));
router.use('/', require('./platformRoutes')); // /api/platforms and /api/users/platforms
router.use('/calendar', require('./calendarRoutes'));
router.use('/ai-analyst', require('./analystRoutes'));
router.use('/ai-assistant', require('./assistantRoutes'));

module.exports = router;
