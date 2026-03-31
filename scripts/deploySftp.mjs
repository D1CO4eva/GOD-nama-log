import fs from 'fs/promises';
import path from 'path';
import { Client as FtpsClient } from 'basic-ftp';
import dotenv from 'dotenv';
import SftpClient from 'ssh2-sftp-client';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });
dotenv.config({ path: path.resolve(process.cwd(), '.env.local'), override: true });

const readEnv = (...keys) => {
  for (const key of keys) {
    const value = process.env[key];
    if (typeof value === 'string' && value.trim()) {
      return value.trim();
    }
  }
  return '';
};

const readBooleanEnv = (keys, fallback) => {
  const raw = readEnv(...keys);
  if (!raw) return fallback;
  const normalized = raw.toLowerCase();
  if (['1', 'true', 'yes', 'on'].includes(normalized)) return true;
  if (['0', 'false', 'no', 'off'].includes(normalized)) return false;
  return fallback;
};

const toPosix = (value) => value.replace(/\\/g, '/');

const assertRequired = (keyMap) => {
  const missing = Object.entries(keyMap)
    .filter(([, value]) => !value)
    .map(([key]) => key);

  if (!missing.length) return;

  console.error('Missing required environment variables:', missing.join(', '));
  process.exit(1);
};

const assertLocalDirExists = async (localDir) => {
  try {
    const stats = await fs.stat(localDir);
    if (!stats.isDirectory()) {
      throw new Error(`Path is not a directory: ${localDir}`);
    }
  } catch (error) {
    console.error(`Local directory not found: ${localDir}`);
    console.error('Run `npm run build:only` first or set SFTP_LOCAL_DIR / FTPS_LOCAL_DIR.');
    if (error instanceof Error) {
      console.error(error.message);
    }
    process.exit(1);
  }
};

const removeLocalHtaccessIfPresent = async (localDir) => {
  const filePath = path.join(localDir, '.htaccess');
  try {
    await fs.unlink(filePath);
    console.log(`Removed local file before upload: ${filePath}`);
  } catch (error) {
    const code = error && typeof error === 'object' && 'code' in error ? error.code : '';
    if (code !== 'ENOENT') throw error;
  }
};

const clearRemoteDir = async (sftp, remoteDir) => {
  const exists = await sftp.exists(remoteDir);
  if (exists) {
    await sftp.rmdir(remoteDir, true);
  }
  await sftp.mkdir(remoteDir, true);
};

const deployWithSftp = async ({
  host,
  port,
  username,
  password,
  remoteDir,
  localDir,
  clearRemote,
  privateKey,
  passphrase
}) => {
  const sftp = new SftpClient('god-nama-log-deploy');
  try {
    console.log(`Connecting to ${host}:${port} via SFTP`);
    await sftp.connect({
      host,
      port,
      username,
      password: password || undefined,
      privateKey: privateKey || undefined,
      passphrase: passphrase || undefined,
      readyTimeout: 30000
    });

    if (clearRemote) {
      console.log(`Clearing remote directory: ${remoteDir}`);
      await clearRemoteDir(sftp, remoteDir);
    } else {
      await sftp.mkdir(remoteDir, true);
    }

    console.log(`Uploading ${localDir} -> ${remoteDir}`);
    await sftp.uploadDir(localDir, remoteDir);
    console.log('SFTP deployment complete.');
  } finally {
    await sftp.end();
  }
};

const deployWithFtps = async ({
  host,
  port,
  username,
  password,
  remoteDir,
  localDir,
  clearRemote
}) => {
  const secure = readBooleanEnv(['FTPS_SECURE', 'SFTP_SECURE'], true);
  const verbose = readBooleanEnv(['FTPS_VERBOSE', 'SFTP_VERBOSE'], false);

  const client = new FtpsClient(30000);
  client.ftp.verbose = verbose;

  try {
    console.log(`Connecting to ${host}:${port} via FTPS (secure=${secure})`);
    await client.access({
      host,
      port,
      user: username,
      password,
      secure
    });

    console.log(`Preparing remote directory: ${remoteDir}`);
    await client.ensureDir(remoteDir);
    await client.cd(remoteDir);

    if (clearRemote) {
      console.log('Clearing remote directory before upload...');
      await client.clearWorkingDir();
    }

    console.log(`Uploading ${localDir} -> ${remoteDir}`);
    await client.uploadFromDir(localDir);
    console.log('FTPS deployment complete.');
  } finally {
    client.close();
  }
};

const run = async () => {
  const deployProtocolInput = readEnv('DEPLOY_PROTOCOL').toLowerCase();
  const hasSftpHost = Boolean(readEnv('SFTP_HOST'));
  const hasFtpsHost = Boolean(readEnv('FTPS_HOST'));
  const deployProtocol =
    deployProtocolInput === 'sftp' || deployProtocolInput === 'ftps'
      ? deployProtocolInput
      : hasFtpsHost && !hasSftpHost
        ? 'ftps'
        : 'sftp';

  const host = readEnv('SFTP_HOST', 'FTPS_HOST');
  const port = Number(readEnv('SFTP_PORT', 'FTPS_PORT') || (deployProtocol === 'ftps' ? '21' : '22'));
  const username = readEnv('SFTP_USER', 'FTPS_USER');
  const password = readEnv('SFTP_PASSWORD', 'FTPS_PASSWORD');
  const remoteDir = toPosix(readEnv('SFTP_REMOTE_DIR', 'FTPS_REMOTE_DIR'));
  const localDir = path.resolve(process.cwd(), readEnv('SFTP_LOCAL_DIR', 'FTPS_LOCAL_DIR') || 'dist');
  const clearRemote = readBooleanEnv(['SFTP_CLEAR_REMOTE', 'FTPS_CLEAR_REMOTE'], false);
  const privateKeyPath = readEnv('SFTP_PRIVATE_KEY_PATH');
  const privateKeyInline = readEnv('SFTP_PRIVATE_KEY');
  const passphrase = readEnv('SFTP_PASSPHRASE');

  const privateKey =
    privateKeyInline || (privateKeyPath ? await fs.readFile(path.resolve(process.cwd(), privateKeyPath), 'utf8') : '');

  assertRequired({
    SFTP_HOST_OR_FTPS_HOST: host,
    SFTP_USER_OR_FTPS_USER: username,
    SFTP_REMOTE_DIR_OR_FTPS_REMOTE_DIR: remoteDir
  });

  if (!password && !privateKey) {
    console.error('Provide either SFTP_PASSWORD/FTPS_PASSWORD or SFTP_PRIVATE_KEY(_PATH).');
    process.exit(1);
  }

  await assertLocalDirExists(localDir);
  await removeLocalHtaccessIfPresent(localDir);

  try {
    if (deployProtocol === 'ftps') {
      await deployWithFtps({
        host,
        port,
        username,
        password,
        remoteDir,
        localDir,
        clearRemote
      });
      return;
    }

    await deployWithSftp({
      host,
      port,
      username,
      password,
      remoteDir,
      localDir,
      clearRemote,
      privateKey,
      passphrase
    });
  } catch (error) {
    console.error(`${deployProtocol.toUpperCase()} deployment failed.`);
    if (error instanceof Error) {
      console.error(error.message);
    } else {
      console.error(String(error));
    }
    process.exit(1);
  }
};

void run();
