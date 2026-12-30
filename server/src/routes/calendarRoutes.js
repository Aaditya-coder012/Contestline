const router = require('express').Router();
const ctrl = require('../controllers/calendarController');
const validate = require('../middleware/validate');
const { requireAuth } = require('../middleware/authMiddleware');
const { syncLimiter, authLimiter } = require('../middleware/rateLimiter');
const { contestIdParamsSchema } = require('../validators/calendarValidator');

router.get('/connect', authLimiter, requireAuth, ctrl.connect);
router.post('/connected', syncLimiter, requireAuth, ctrl.markConnected);
router.delete('/connection', syncLimiter, requireAuth, ctrl.disconnect);
router.post('/auto-sync', syncLimiter, requireAuth, ctrl.autoSync);
router.get('/callback', authLimiter, ctrl.callback); // redirects to the client itself, even on failure
router.post('/sync/:contestId', syncLimiter, requireAuth, validate({ params: contestIdParamsSchema }), ctrl.sync);
router.delete('/event/:contestId', syncLimiter, requireAuth, validate({ params: contestIdParamsSchema }), ctrl.removeEvent);

module.exports = router;
