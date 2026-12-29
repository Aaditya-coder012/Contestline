const router = require('express').Router();
const ctrl = require('../controllers/contestController');
const { requireAuth } = require('../middleware/authMiddleware');
const { aiLimiter } = require('../middleware/rateLimiter');
const validate = require('../middleware/validate');
const { listQuerySchema, idParamsSchema, prepBodySchema } = require('../validators/contestValidator');

router.get('/', validate({ query: listQuerySchema }), ctrl.list);
router.get('/:id', validate({ params: idParamsSchema }), ctrl.get);
router.post('/:id/prep', requireAuth, aiLimiter, validate({ params: idParamsSchema, body: prepBodySchema }), ctrl.prep);

module.exports = router;
