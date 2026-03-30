const trimTrailingSlash = (value: string): string => value.replace(/\/+$/, '');
const DEV_USERS_PROXY_PATH = '/api/users-script';
const DEV_NAMA_LOGS_PROXY_PATH = '/api/nama-logs-script';
const DEV_AUDIT_PROXY_PATH = '/api/auth-audit-script';

const apiBase = (import.meta.env.VITE_API_BASE || '').trim();
const explicitAppsScriptUrl = (import.meta.env.VITE_APPS_SCRIPT_URL || '').trim();
const explicitUsersScriptUrl = (import.meta.env.VITE_USERS_SCRIPT_URL || '').trim();
const explicitNamaLogsScriptUrl = (import.meta.env.VITE_NAMA_LOGS_SCRIPT_URL || '').trim();
const explicitAuthAuditScriptUrl = (import.meta.env.VITE_AUTH_AUDIT_SCRIPT_URL || '').trim();

const resolvedAppsScriptUrl =
  explicitAppsScriptUrl || (apiBase ? `${trimTrailingSlash(apiBase)}/exec` : '');

export const APP_CONFIG = {
  appName: (import.meta.env.VITE_APP_NAME || 'Nama Log').trim(),
  apiBase: apiBase ? trimTrailingSlash(apiBase) : '',
  usersScriptUrl: (explicitUsersScriptUrl || resolvedAppsScriptUrl)
    ? trimTrailingSlash(explicitUsersScriptUrl || resolvedAppsScriptUrl)
    : '',
  namaLogsScriptUrl: (explicitNamaLogsScriptUrl || resolvedAppsScriptUrl)
    ? trimTrailingSlash(explicitNamaLogsScriptUrl || resolvedAppsScriptUrl)
    : '',
  authAuditScriptUrl: explicitAuthAuditScriptUrl ? trimTrailingSlash(explicitAuthAuditScriptUrl) : ''
};

export const ensureUsersScriptUrl = (): string => {
  if (!APP_CONFIG.usersScriptUrl) {
    throw new Error(
      'Missing Users API configuration. Set VITE_USERS_SCRIPT_URL (or VITE_APPS_SCRIPT_URL) in your environment.'
    );
  }
  if (import.meta.env.DEV) {
    return DEV_USERS_PROXY_PATH;
  }
  return APP_CONFIG.usersScriptUrl;
};

export const ensureNamaLogsScriptUrl = (): string => {
  if (!APP_CONFIG.namaLogsScriptUrl) {
    throw new Error(
      'Missing Nama Logs API configuration. Set VITE_NAMA_LOGS_SCRIPT_URL (or VITE_APPS_SCRIPT_URL) in your environment.'
    );
  }
  if (import.meta.env.DEV) {
    return DEV_NAMA_LOGS_PROXY_PATH;
  }
  return APP_CONFIG.namaLogsScriptUrl;
};

export const ensureAuthAuditScriptUrl = (): string => {
  if (!APP_CONFIG.authAuditScriptUrl) {
    throw new Error('Missing Auth Audit API configuration. Set VITE_AUTH_AUDIT_SCRIPT_URL in your environment.');
  }
  if (import.meta.env.DEV) {
    return DEV_AUDIT_PROXY_PATH;
  }
  return APP_CONFIG.authAuditScriptUrl;
};
