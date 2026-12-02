const path = require('path');
const os = require('os');
const fs = require('fs/promises');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.NODE_ENV = 'test';
process.env.STORAGE = 'local';
process.env.CACHE_DRIVER = 'memory';

const testUploadDir = path.join(os.tmpdir(), `madina-travel-test-uploads-${process.pid}`);
process.env.UPLOAD_DIR = testUploadDir;

let mongoServer;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  const uri = mongoServer.getUri();
  process.env.MONGODB_URI = uri;
  await mongoose.connect(uri);
});

afterAll(async () => {
  const cacheService = require('../src/services/cacheService');
  await cacheService.close().catch(() => {});
  await mongoose.disconnect().catch(() => {});
  if (mongoServer) {
    await mongoServer.stop();
  }
  await fs.rm(testUploadDir, { recursive: true, force: true }).catch(() => {});
});
