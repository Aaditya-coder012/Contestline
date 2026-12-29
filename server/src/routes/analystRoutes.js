const router = require('express').Router();
const ctrl = require('../controllers/analystController');
const { requireAuth } = require('../middleware/authMiddleware');
const { syncLimiter, aiLimiter } = require('../middleware/rateLimiter');
const validate = require('../middleware/validate');
const {
  syncHistorySchema,
  importHistorySchema,
  generateReportSchema,
  reportIdParamsSchema,
  toggleTaskSchema,
  chatSchema,
} = require('../validators/analystValidator');

router.use(requireAuth);

router.get('/overview', ctrl.overview);
router.get('/platforms', ctrl.platforms);
router.get('/topics', ctrl.topics);
router.get('/strengths-weaknesses', ctrl.strengthsWeaknesses);
router.get('/difficulty', ctrl.difficulty);
router.get('/trends', ctrl.trends);
router.get('/recommendations', ctrl.recommendations);
router.get('/roadmap', ctrl.roadmap);
router.get('/report-history', ctrl.reportHistory);
router.get('/chat', ctrl.getChat);

router.post('/sync-history', syncLimiter, validate({ body: syncHistorySchema }), ctrl.syncHistory);
router.post('/import', syncLimiter, validate({ body: importHistorySchema }), ctrl.importHistory);
router.post('/load-demo', syncLimiter, ctrl.loadDemo);
router.post('/clear-demo', syncLimiter, ctrl.clearDemo);
router.post('/generate-report', aiLimiter, validate({ body: generateReportSchema }), ctrl.generateReport);
router.patch('/reports/:reportId/tasks', syncLimiter, validate({ params: reportIdParamsSchema, body: toggleTaskSchema }), ctrl.toggleTask);
router.post('/chat', aiLimiter, validate({ body: chatSchema }), ctrl.chat);

module.exports = router;
