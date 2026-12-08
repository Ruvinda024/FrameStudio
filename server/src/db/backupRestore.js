import { execFile, spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import fsSync from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import mysql from 'mysql2/promise';
import { env } from '../config/env.js';

const execFileAsync = promisify(execFile);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '../../../');
export const BACKUPS_DIR = path.join(ROOT_DIR, 'database/backups');

async function resolveMysqlBinary(toolName) {
  const candidates = [
    process.env[`${toolName.toUpperCase()}_BIN`],
    toolName,
    `C:\\wamp64\\bin\\mysql\\mysql8.4.7\\bin\\${toolName}.exe`,
    `C:\\Program Files\\MySQL\\MySQL Server 8.0\\bin\\${toolName}.exe`,
    `C:\\xampp\\mysql\\bin\\${toolName}.exe`,
  ].filter(Boolean);

  for (const cand of candidates) {
    if (!cand.includes('\\') && !cand.includes('/')) {
      try {
        await execFileAsync(cand, ['--version']);
        return cand;
      } catch {
        continue;
      }
    } else if (fsSync.existsSync(cand)) {
      return cand;
    }
  }

  // Scan C:\wamp64\bin\mysql\* on Windows WAMP installations
  const wampBase = 'C:\\wamp64\\bin\\mysql';
  if (fsSync.existsSync(wampBase)) {
    const dirs = await fs.readdir(wampBase);
    for (const d of dirs.sort().reverse()) {
      const p = path.join(wampBase, d, 'bin', `${toolName}.exe`);
      if (fsSync.existsSync(p)) return p;
    }
  }
  return null;
}

export async function createDatabaseBackup(outputPath = null) {
  await fs.mkdir(BACKUPS_DIR, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const targetFile =
    outputPath || path.join(BACKUPS_DIR, `framestudio_${env.db.database}_${stamp}.sql`);

  const mysqldumpBin = await resolveMysqlBinary('mysqldump');
  if (!mysqldumpBin) {
    throw new Error('mysqldump binary was not found. Install MySQL client tools or set MYSQLDUMP_BIN.');
  }

  const args = [
    `--host=${env.db.host}`,
    `--port=${env.db.port}`,
    `--user=${env.db.user}`,
    '--single-transaction',
    '--routines',
    '--triggers',
    '--set-gtid-purged=OFF',
    env.db.database,
  ];

  const { stdout } = await execFileAsync(mysqldumpBin, args, {
    env: { ...process.env, MYSQL_PWD: env.db.password },
    maxBuffer: 64 * 1024 * 1024,
  });

  await fs.writeFile(targetFile, stdout, 'utf8');
  return {
    file: targetFile,
    bytes: Buffer.byteLength(stdout, 'utf8'),
    tool: mysqldumpBin,
  };
}

export async function restoreDatabaseFromFile(sqlFilePath, targetDatabase, creds = null) {
  if (!targetDatabase) {
    throw new Error('Explicit targetDatabase is required for safe restore.');
  }
  const dbUser = creds?.user || env.db.user;
  const dbPass = creds?.password !== undefined ? creds.password : env.db.password;
  const sql = await fs.readFile(sqlFilePath, 'utf8');
  const conn = await mysql.createConnection({
    host: env.db.host,
    port: env.db.port,
    user: dbUser,
    password: dbPass,
    multipleStatements: true,
  });

  try {
    await conn.query(
      `CREATE DATABASE IF NOT EXISTS \`${targetDatabase}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`
    );
    await conn.query(`USE \`${targetDatabase}\`;`);

    const mysqlBin = await resolveMysqlBinary('mysql');
    if (mysqlBin) {
      await new Promise((resolve, reject) => {
        const child = spawn(
          mysqlBin,
          [`--host=${env.db.host}`, `--port=${env.db.port}`, `--user=${dbUser}`, targetDatabase],
          { env: { ...process.env, MYSQL_PWD: dbPass }, stdio: ['pipe', 'pipe', 'pipe'] }
        );
        let stderr = '';
        child.stderr.on('data', (d) => {
          stderr += d.toString();
        });
        child.on('error', reject);
        child.on('close', (code) => {
          if (code === 0) resolve();
          else reject(new Error(stderr.trim() || `mysql restore exited with code ${code}`));
        });
        child.stdin.end(sql);
      });
    } else {
      await conn.query(sql);
    }
    return { targetDatabase, restoredFrom: sqlFilePath };
  } finally {
    await conn.end();
  }
}

/**
 * Backup primary DB and verify clean restore inside an isolated temporary database
 * without modifying or overwriting the active database.
 */
export async function verifyBackupAndIsolatedRestore(creds = null) {
  const backup = await createDatabaseBackup(path.join(BACKUPS_DIR, `qa_isolated_verify_${Date.now()}.sql`));
  const isolatedDb = `${env.db.database}_restore_qa_${Date.now()}`;
  const dbUser = creds?.user || env.db.user;
  const dbPass = creds?.password !== undefined ? creds.password : env.db.password;
  const conn = await mysql.createConnection({
    host: env.db.host,
    port: env.db.port,
    user: dbUser,
    password: dbPass,
    multipleStatements: true,
  });

  try {
    await restoreDatabaseFromFile(backup.file, isolatedDb, { user: dbUser, password: dbPass });

    const [[srcCount]] = await conn.query(
      `SELECT COUNT(*) AS tablesCount FROM information_schema.TABLES WHERE TABLE_SCHEMA = ?`,
      [env.db.database]
    );
    const [[dstCount]] = await conn.query(
      `SELECT COUNT(*) AS tablesCount FROM information_schema.TABLES WHERE TABLE_SCHEMA = ?`,
      [isolatedDb]
    );
    const [[fkCheck]] = await conn.query(
      `SELECT COUNT(*) AS fkCount FROM information_schema.TABLE_CONSTRAINTS WHERE TABLE_SCHEMA = ? AND CONSTRAINT_TYPE = 'FOREIGN KEY'`,
      [isolatedDb]
    );
    const [[pkgSrc]] = await conn.query(`SELECT COUNT(*) AS c FROM \`${env.db.database}\`.packages`);
    const [[pkgDst]] = await conn.query(`SELECT COUNT(*) AS c FROM \`${isolatedDb}\`.packages`);

    if (Number(srcCount.tablesCount) !== Number(dstCount.tablesCount)) {
      throw new Error(`Table mismatch: source=${srcCount.tablesCount}, restored=${dstCount.tablesCount}`);
    }
    if (Number(pkgSrc.c) !== Number(pkgDst.c)) {
      throw new Error(`Row mismatch in packages: source=${pkgSrc.c}, restored=${pkgDst.c}`);
    }

    return {
      verified: true,
      backupBytes: backup.bytes,
      tablesRestored: Number(dstCount.tablesCount),
      foreignKeysRestored: Number(fkCheck.fkCount),
      packagesRowsMatched: Number(pkgDst.c),
    };
  } finally {
    await conn.query(`DROP DATABASE IF EXISTS \`${isolatedDb}\`;`);
    await conn.end();
    await fs.unlink(backup.file).catch(() => {});
  }
}

const isCli = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);
if (isCli) {
  const cmd = process.argv[2] || 'backup';
  const getFlag = (name) => {
    const p = process.argv.find((a) => a.startsWith(`--${name}=`));
    return p ? p.slice(name.length + 3) : undefined;
  };
  const creds = {
    user: getFlag('db-user') || process.env.DB_ADMIN_USER || env.db.user,
    password: getFlag('db-password') !== undefined ? getFlag('db-password') : (process.env.DB_ADMIN_PASSWORD ?? env.db.password),
  };

  (async () => {
    if (cmd === 'backup') {
      const r = await createDatabaseBackup(process.argv[3] || null);
      console.log(`[db-backup] Created ${r.file} (${r.bytes} bytes) via ${r.tool}`);
    } else if (cmd === 'restore') {
      const file = process.argv[3];
      const db = process.argv[4];
      if (!file || !db) {
        throw new Error('Usage: node src/db/backupRestore.js restore <sqlFilePath> <targetDatabase>');
      }
      if (db === env.db.database && !process.argv.includes('--force-overwrite-primary')) {
        throw new Error('Refusing to overwrite primary DB without --force-overwrite-primary.');
      }
      const r = await restoreDatabaseFromFile(file, db, creds);
      console.log(`[db-restore] Restored ${r.restoredFrom} into ${r.targetDatabase}`);
    } else if (cmd === 'verify-isolated') {
      const r = await verifyBackupAndIsolatedRestore(creds);
      console.log('[db-verify-restore] Isolated backup & restore passed:', JSON.stringify(r));
    } else {
      throw new Error(`Unknown command "${cmd}". Use backup | restore | verify-isolated.`);
    }
  })().catch((err) => {
    console.error('[db-tool] Error:', err.message);
    process.exit(1);
  });
}
