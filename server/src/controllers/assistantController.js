const assistantService = require('../services/assistant/assistantService');
const { sendSuccess } = require('../utils/apiResponse');

exports.getHistory = async (req, res, next) => {
  try {
    const messages = await assistantService.getHistory(req.user._id);
    return sendSuccess(res, { messages });
  } catch (err) {
    next(err);
  }
};

exports.chat = async (req, res, next) => {
  try {
    const { message, pageContext } = req.validated.body;
    const data = await assistantService.chatWithAssistant({
      user: req.user,
      message,
      pageContext,
    });
    return sendSuccess(res, data);
  } catch (err) {
    next(err);
  }
};

exports.clearHistory = async (req, res, next) => {
  try {
    const messages = await assistantService.clearHistory(req.user._id);
    return sendSuccess(res, { messages });
  } catch (err) {
    next(err);
  }
};
