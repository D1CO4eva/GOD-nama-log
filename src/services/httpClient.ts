export class ApiError extends Error {
  readonly status: number;
  readonly payload?: unknown;

  constructor(message: string, status: number, payload?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.payload = payload;
  }
}

interface PostJsonOptions {
  bearerToken?: string;
}

const isAppsScriptUrl = (url: string): boolean => {
  try {
    const parsed = new URL(url);
    const host = (parsed.hostname || '').toLowerCase();
    return host === 'script.google.com' || host.endsWith('.script.google.com') || host === 'script.googleusercontent.com';
  } catch {
    return false;
  }
};

const parseJsonResponse = async <TResponse>(response: Response): Promise<TResponse> => {
  const rawText = await response.text();
  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  const looksLikeHtml =
    contentType.includes('text/html') ||
    /^\s*<!doctype html/i.test(rawText) ||
    /^\s*<html/i.test(rawText);

  if (looksLikeHtml) {
    const hasGoogleDriveError =
      rawText.includes('Sorry, unable to open the file at this time') ||
      rawText.includes('<title>Page Not Found</title>');
    const hasGoogleSignInError =
      rawText.includes('accounts.google.com/v3/signin') ||
      rawText.includes('<title>Sign in - Google Accounts</title>');
    const message = hasGoogleDriveError
      ? 'Apps Script endpoint rejected the request (Google returned a Drive Page Not Found/Unauthorized page). Verify the deployed Web App /exec URL and deployment access permissions.'
      : hasGoogleSignInError
        ? 'Apps Script endpoint requires Google sign-in. Redeploy Web App as "Execute as: Me" and "Who has access: Anyone with the link" (or allow your org users), then use the /exec URL.'
        : 'Endpoint returned HTML instead of JSON. Verify your API URL points to the deployed Apps Script /exec endpoint.';
    throw new ApiError(message, response.status || 500, {
      status: response.status,
      contentType,
      responseSnippet: rawText.slice(0, 300)
    });
  }

  let parsed: unknown = null;
  try {
    parsed = rawText ? JSON.parse(rawText) : {};
  } catch {
    throw new ApiError(
      'Endpoint returned non-JSON response. Verify Apps Script URL and web app deployment.',
      response.status || 500,
      {
        status: response.status,
        contentType,
        responseSnippet: rawText.slice(0, 300)
      }
    );
  }

  if (!response.ok) {
    let fallbackMessage = 'Request failed';
    if (parsed && typeof parsed === 'object') {
      const record = parsed as Record<string, unknown>;
      const rawMessage = record.message || record.error;
      if (typeof rawMessage === 'string' && rawMessage.trim()) {
        fallbackMessage = rawMessage.trim();
      }
    }
    throw new ApiError(fallbackMessage, response.status, parsed);
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new ApiError(
      'Endpoint returned an unexpected response shape.',
      response.status || 500,
      parsed
    );
  }

  return parsed as TResponse;
};

const withAuthHeaders = (
  options: PostJsonOptions,
  requestKind: 'json' | 'apps-script' | 'none'
): Record<string, string> => {
  const headers: Record<string, string> = {};

  if (requestKind === 'json') {
    headers['Content-Type'] = 'application/json';
  }
  if (requestKind === 'apps-script') {
    // Keep Apps Script requests "simple" to avoid CORS preflight failures on script.google.com.
    headers['Content-Type'] = 'text/plain;charset=utf-8';
  }

  if (options.bearerToken && requestKind !== 'apps-script') {
    headers.Authorization = `Bearer ${options.bearerToken}`;
  }
  return headers;
};

export const postJson = async <TResponse>(
  url: string,
  body: Record<string, unknown>,
  options: PostJsonOptions = {}
): Promise<TResponse> => {
  const appsScriptRequest = isAppsScriptUrl(url);
  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      cache: 'no-cache',
      headers: withAuthHeaders(options, appsScriptRequest ? 'apps-script' : 'json'),
      body: JSON.stringify(body)
    });
  } catch (error) {
    const errorMessage =
      error instanceof Error && error.message
        ? error.message
        : 'Unable to reach server.';
    throw new Error(
      `Unable to reach Apps Script endpoint. ${errorMessage} Check deployment access and URL configuration.`
    );
  }

  return parseJsonResponse<TResponse>(response);
};

export const getJson = async <TResponse>(
  url: string,
  options: PostJsonOptions = {}
): Promise<TResponse> => {
  const appsScriptRequest = isAppsScriptUrl(url);
  let response: Response;
  try {
    response = await fetch(url, {
      method: 'GET',
      cache: 'no-cache',
      headers: withAuthHeaders(options, appsScriptRequest ? 'apps-script' : 'none')
    });
  } catch (error) {
    const errorMessage =
      error instanceof Error && error.message
        ? error.message
        : 'Unable to reach server.';
    throw new Error(
      `Unable to reach Apps Script endpoint. ${errorMessage} Check deployment access and URL configuration.`
    );
  }

  return parseJsonResponse<TResponse>(response);
};
