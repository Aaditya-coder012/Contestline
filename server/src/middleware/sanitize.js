const { AppError } = require('../utils/errors');

const BAD_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

// Input guard: operator-like ($...), dotted, or prototype-pollution keys never reach handlers.
function hasBadKey(value, depth = 0) {
  if (!value || typeof value !== 'object' || depth > 8) return false;
  return Object.keys(value).some((k) => BAD_KEYS.has(k) || k.startsWith('$') || k.includes('.') || hasBadKey(value[k], depth + 1));
}

module.exports = function sanitize(req, res, next) {
  if (hasBadKey(req.body) || hasBadKey(req.query) || hasBadKey(req.params)) {
    return next(new AppError(400, 'INVALID_INPUT', 'Request contains disallowed characters'));
  }
  next();
};
