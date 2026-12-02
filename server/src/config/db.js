const mongoose = require('mongoose');
const env = require('./env');

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Connects to MongoDB with configurable retry & backoff so transient startup
 * races (such as Docker Compose mongo container initialization) recover cleanly.
 */
const connectDB = async (uriOverride) => {
  const uri = uriOverride || env.mongoUri;
  mongoose.set('strictQuery', true);

  let attempt = 0;
  while (attempt < env.mongoMaxRetries) {
    attempt += 1;
    try {
      await mongoose.connect(uri, {
        maxPoolSize: 20,
        serverSelectionTimeoutMS: 5000,
        socketTimeoutMS: 45000,
      });
      return mongoose.connection;
    } catch (error) {
      const isLast = attempt >= env.mongoMaxRetries;
      if (isLast) {
        throw new Error(`MongoDB connection failed after ${attempt} attempts: ${error.message}`);
      }
      const backoff = env.mongoRetryDelayMs * attempt;
      if (!env.isTest) {
        console.warn(`[DB] Attempt ${attempt} failed (${error.message}). Retrying in ${backoff}ms...`);
      }
      await sleep(backoff);
    }
  }
  return mongoose.connection;
};

const disconnectDB = async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
};

module.exports = { connectDB, disconnectDB };
