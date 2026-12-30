const MongoStore = require('connect-mongo');
const mongoose = require('mongoose');
const { ensureDatabaseConnected, isDatabaseConnected } = require('./config/database');
const { createApp } = require('./app');

let cachedApp = null;
let cachedDbConnected = false;

function getApp() {
  const dbConnected = isDatabaseConnected();
  if (!cachedApp || dbConnected !== cachedDbConnected) {
    const sessionStore = dbConnected
      ? MongoStore.create({
          client: mongoose.connection.getClient(),
          collectionName: 'sessions',
          ttl: 7 * 24 * 3600,
        })
      : undefined;
    cachedApp = createApp({ sessionStore });
    cachedDbConnected = dbConnected;
  }
  return cachedApp;
}

module.exports = async function handler(req, res) {
  await ensureDatabaseConnected();
  const app = getApp();
  return app(req, res);
};
