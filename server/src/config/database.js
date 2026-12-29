const mongoose = require('mongoose');
const env = require('./env');
const logger = require('./logger');

mongoose.set('strictQuery', true);
mongoose.set('bufferCommands', false);

let listenersBound = false;
let hasConnected = false;

async function connectDatabase(uri = env.MONGODB_URI) {
  if (!uri) {
    logger.info('MONGODB_URI not configured — running in in-memory fallback mode');
    return null;
  }
  if (!listenersBound) {
    listenersBound = true;
    mongoose.connection.on('disconnected', () => {
      if (hasConnected) logger.warn('MongoDB disconnected');
    });
    mongoose.connection.on('reconnected', () => logger.info('MongoDB reconnected'));
    mongoose.connection.on('error', (err) => {
      if (hasConnected) logger.error('MongoDB error', { err });
    });
  }
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 3000, maxPoolSize: 10 });
    hasConnected = true;
    logger.info('MongoDB connected');
    return mongoose.connection;
  } catch (err) {
    logger.warn('MongoDB not connected — running in in-memory fallback mode', { message: err.message });
    return null;
  }
}

async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
}

const isDatabaseConnected = () => mongoose.connection.readyState === 1;

module.exports = { connectDatabase, disconnectDatabase, isDatabaseConnected };
