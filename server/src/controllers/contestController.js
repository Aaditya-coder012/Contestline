const contestService = require('../services/contest/contestService');
const contestPrepService = require('../services/contest/contestPrepService');
const { sendSuccess } = require('../utils/apiResponse');

exports.list = async (req, res, next) => {
  try {
    const { items, total, page, limit, sourceHealth, summary } = await contestService.listContests(req.validated.query, req.user || null);
    return sendSuccess(res, { contests: items }, {
      meta: { total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)), serverTime: new Date().toISOString(), sourceHealth, summary },
    });
  } catch (err) { next(err); }
};

exports.get = async (req, res, next) => {
  try {
    const { contest, sourceHealth } = await contestService.getContest(req.validated.params.id, req.user || null);
    return sendSuccess(res, { contest }, { meta: { serverTime: new Date().toISOString(), sourceHealth } });
  } catch (err) { next(err); }
};

exports.prep = async (req, res, next) => {
  try {
    const { focusTags, experienceLevel, timeAvailable } = req.validated.body;
    const result = await contestPrepService.generatePrepPlan({
      contestId: req.validated.params.id,
      user: req.user || null,
      focusTags,
      experienceLevel,
      timeAvailable,
    });
    return sendSuccess(res, result);
  } catch (err) { next(err); }
};
