import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

const parseEnvFile = (raw: string): Record<string, string> => {
  const out: Record<string, string> = {};
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const separator = trimmed.indexOf('=');
    if (separator <= 0) continue;
    const key = trimmed.slice(0, separator).trim();
    const value = trimmed.slice(separator + 1).trim();
    out[key] = value;
  }
  return out;
};

const buildAppsScriptProxy = (appsScriptUrl: string, localPath: string) => {
  const trimmed = (appsScriptUrl || '').trim();
  if (!trimmed) return undefined;

  try {
    const parsed = new URL(trimmed);
    const target = `${parsed.protocol}//${parsed.host}`;
    const proxiedPath = `${parsed.pathname}${parsed.search || ''}`;

    return {
      [localPath]: {
        target,
        changeOrigin: true,
        secure: parsed.protocol === 'https:',
        rewrite: () => proxiedPath
      }
    };
  } catch {
    return undefined;
  }
};

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const examplePath = path.resolve(process.cwd(), '.env.example');
  const fallbackEnv =
    fs.existsSync(examplePath) ? parseEnvFile(fs.readFileSync(examplePath, 'utf8')) : {};

  const appName = env.VITE_APP_NAME || fallbackEnv.VITE_APP_NAME || 'Nama Log';
  const apiBase = env.VITE_API_BASE || fallbackEnv.VITE_API_BASE || '';
  const usersScriptUrl =
    env.VITE_USERS_SCRIPT_URL || fallbackEnv.VITE_USERS_SCRIPT_URL || env.VITE_APPS_SCRIPT_URL || fallbackEnv.VITE_APPS_SCRIPT_URL || '';
  const namaLogsScriptUrl =
    env.VITE_NAMA_LOGS_SCRIPT_URL || fallbackEnv.VITE_NAMA_LOGS_SCRIPT_URL || env.VITE_APPS_SCRIPT_URL || fallbackEnv.VITE_APPS_SCRIPT_URL || '';
  const authAuditScriptUrl =
    env.VITE_AUTH_AUDIT_SCRIPT_URL || fallbackEnv.VITE_AUTH_AUDIT_SCRIPT_URL || '';
  const configuredPublicBase =
    env.VITE_PUBLIC_BASE || fallbackEnv.VITE_PUBLIC_BASE || (mode === 'production' ? '/namalog/' : '/');
  const normalizedPublicBase = (() => {
    const trimmed = configuredPublicBase.trim();
    if (!trimmed) return '/';
    const withLeadingSlash = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
    return withLeadingSlash.endsWith('/') ? withLeadingSlash : `${withLeadingSlash}/`;
  })();
  const usersProxy = buildAppsScriptProxy(usersScriptUrl, '/api/users-script');
  const namaLogsProxy = buildAppsScriptProxy(namaLogsScriptUrl, '/api/nama-logs-script');
  const authAuditProxy = buildAppsScriptProxy(authAuditScriptUrl, '/api/auth-audit-script');
  const proxy = {
    ...(usersProxy || {}),
    ...(namaLogsProxy || {}),
    ...(authAuditProxy || {})
  };

  return {
    base: normalizedPublicBase,
    plugins: [react()],
    define: {
      'import.meta.env.VITE_APP_NAME': JSON.stringify(appName),
      'import.meta.env.VITE_API_BASE': JSON.stringify(apiBase),
      'import.meta.env.VITE_USERS_SCRIPT_URL': JSON.stringify(usersScriptUrl),
      'import.meta.env.VITE_NAMA_LOGS_SCRIPT_URL': JSON.stringify(namaLogsScriptUrl),
      'import.meta.env.VITE_AUTH_AUDIT_SCRIPT_URL': JSON.stringify(authAuditScriptUrl),
      'import.meta.env.VITE_APPS_SCRIPT_URL': JSON.stringify(
        env.VITE_APPS_SCRIPT_URL || fallbackEnv.VITE_APPS_SCRIPT_URL || ''
      )
    },
    server: {
      host: '0.0.0.0',
      port: 6001,
      strictPort: true,
      proxy
    },
    preview: {
      host: '0.0.0.0',
      port: 6001,
      strictPort: true
    },
    resolve: {
      alias: {
        '@': '/src'
      }
    }
  };
});
