const fs = require('fs/promises');
const path = require('path');
const env = require('../config/env');
const { connectDB, disconnectDB } = require('../config/db');
const models = require('../models');

/**
 * Cron-ready JSON backup script exporting every MongoDB collection and pruning
 * backups older than BACKUP_RETENTION_DAYS.
 */
const runBackup = async ({ outputDir = env.backupDir } = {}) => {
  await connectDB();
  await fs.mkdir(outputDir, { recursive: true });

  const now = new Date();
  const timestamp = now.toISOString().replace(/[:.]/g, '-');
  const backupData = {
    meta: {
      app: env.appName,
      exportedAt: now.toISOString(),
      collections: {},
    },
    collections: {},
  };

  for (const [name, Model] of Object.entries(models)) {
    const docs = await Model.find().lean();
    backupData.collections[name] = docs;
    backupData.meta.collections[name] = docs.length;
  }

  const filePath = path.join(outputDir, `madina-travel-backup-${timestamp}.json`);
  await fs.writeFile(filePath, JSON.stringify(backupData, null, 2), 'utf8');

  // Prune older backup files beyond retention window
  const files = await fs.readdir(outputDir);
  const cutoffMs = now.getTime() - env.backupRetentionDays * 24 * 60 * 60 * 1000;
  for (const file of files) {
    if (!file.startsWith('madina-travel-backup-') || !file.endsWith('.json')) continue;
    const full = path.join(outputDir, file);
    const stat = await fs.stat(full);
    if (stat.mtimeMs < cutoffMs) {
      await fs.unlink(full);
    }
  }

  return { filePath, counts: backupData.meta.collections };
};

if (require.main === module) {
  runBackup()
    .then(async (result) => {
      console.log('[Backup] Completed:', result);
      await disconnectDB();
      process.exit(0);
    })
    .catch(async (err) => {
      console.error('[Backup] Failed:', err.message);
      await disconnectDB().catch(() => {});
      process.exit(1);
    });
}

module.exports = { runBackup };
