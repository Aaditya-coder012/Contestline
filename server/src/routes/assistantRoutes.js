const router = require('express').Router();
const ctrl = require('../controllers/assistantController');
const { requireAuth } = require('../middleware/authMiddleware');
const { aiLimiter } = require('../middleware/rateLimiter');
const validate = require('../middleware/validate');
const { assistantChatSchema } = require('../validators/assistantValidator');

router.use(requireAuth);

router.get('/history', ctrl.getHistory);
router.delete('/history', ctrl.clearHistory);
router.post('/chat', aiLimiter, validate({ body: assistantChatSchema }), ctrl.chat);

module.exports = router;
