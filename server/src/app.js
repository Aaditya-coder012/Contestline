const path = require('path');
const fs = require('fs');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const session = require('express-session');
const env = require('./config/env');
const requestLogger = require('./middleware/requestLogger');
const sanitize = require('./middleware/sanitize');
const csrfGuard = require('./middleware/csrf');
const { attachUser } = require('./middleware/authMiddleware');
const { apiLimiter } = require('./middleware/rateLimiter');
const { notFoundHandler, errorHandler } = require('./middleware/errorMiddleware');
const { isDatabaseConnected } = require('./config/database');
const { SESSION_COOKIE } = require('./controllers/authController');
const { isAllowedOrigin } = require('./utils/origin');
const routes = require('./routes');

// sessionStore: injected by server.js (MongoStore). Tests and offline mode use the default in-memory store.
function createApp({ sessionStore } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', env.TRUST_PROXY || 1);

  app.use(requestLogger);
  app.use(helmet({
    contentSecurityPolicy: false,
    frameguard: false,
    crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
  }));
  app.use(
    cors((req, cb) => {
      const origin = req.get('origin');
      const allowed = isAllowedOrigin(req, origin);
      cb(null, {
        origin: allowed,
        credentials: true,
        methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
        allowedHeaders: ['Content-Type', 'Accept', 'Authorization', 'X-Requested-With', 'X-Google-Access-Token'],
      });
    })
  );
  app.use('/api/ai-analyst/import', express.json({ limit: '512kb' }));
  app.use(express.json({ limit: '10kb' }));
  app.use(sanitize);

  app.get('/health', (req, res) => {
    const db = isDatabaseConnected();
    const uptime = Math.round(process.uptime());
    if (!env.MONGODB_URI) {
      return res.status(200).json({ status: 'ok', db: 'in-memory', uptime });
    }
    return res.status(db ? 200 : 503).json({ status: db ? 'ok' : 'degraded', db: db ? 'connected' : 'disconnected', uptime });
  });

  app.use('/api', apiLimiter);
  app.use(
    session({
      name: SESSION_COOKIE,
      secret: env.SESSION_SECRET,
      resave: false,
      saveUninitialized: false, // no cookie until we store something (OAuth state or login)
      rolling: true,
      store: sessionStore,
      proxy: true,
      cookie: { httpOnly: true, sameSite: 'lax', secure: 'auto', maxAge: 7 * 24 * 3600 * 1000 },
    })
  );
  app.use('/api', attachUser, csrfGuard, routes);

  const clientDist = path.resolve(__dirname, '../../client/dist');
  if (!process.env.VERCEL && fs.existsSync(clientDist)) {
    app.use(express.static(clientDist));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/') || req.path === '/api' || req.path === '/health') return next();
      res.sendFile(path.join(clientDist, 'index.html'));
    });
  }

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
