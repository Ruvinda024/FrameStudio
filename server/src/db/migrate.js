import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';
import { env } from '../config/env.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '../../../');

async function getSortedSqlFiles(relativeFolder) {
  const folderPath = path.join(rootDir, relativeFolder);
  const entries = await fs.readdir(folderPath, { withFileTypes: true });
  return entries
    .filter((entry) => entry.isFile() && entry.name.endsWith('.sql'))
    .map((entry) => `${relativeFolder}/${entry.name}`)
    .sort();
}

async function runSqlFile(connection, relativePath) {
  const fullPath = path.join(rootDir, relativePath);
  const sql = await fs.readFile(fullPath, 'utf8');
  await connection.query(sql);
  console.log(`[db] Executed ${relativePath}`);
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const shouldMigrate = args.has('--migrate') || args.size === 0;
  const shouldSeed = args.has('--seed');

  const connection = await mysql.createConnection({
    host: env.db.host,
    port: env.db.port,
    user: env.db.user,
    password: env.db.password,
    multipleStatements: true,
  });

  try {
    await connection.query(
      `CREATE DATABASE IF NOT EXISTS \`${env.db.database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`
    );
    await connection.query(`USE \`${env.db.database}\`;`);

    if (shouldMigrate) {
      const migrations = await getSortedSqlFiles('database/migrations');
      for (const file of migrations) {
        await runSqlFile(connection, file);
      }
    }

    if (shouldSeed) {
      const seeds = await getSortedSqlFiles('database/seeds');
      for (const file of seeds) {
        await runSqlFile(connection, file);
      }
    }

    console.log('[db] Setup completed successfully.');
  } finally {
    await connection.end();
  }
}

main().catch((error) => {
  console.error('[db] Migration/seed failed:', error.message);
  process.exit(1);
});
