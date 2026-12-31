export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export interface ApiResult<T> {
  ok: boolean;
  status: number;
  data: T | null;
  message: string;
}

interface ApiOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
}

export async function apiRequest<T>(
  path: string,
  options: ApiOptions = {}
): Promise<ApiResult<T>> {
  const method = options.method ?? 'GET';
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (method !== 'GET') headers['X-CSRF'] = '1';

  let body: string | undefined;
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(options.body);
  }

  let response: Response;
  try {
    response = await fetch(path, {
      method,
      headers,
      body,
      credentials: 'same-origin',
      cache: 'no-store',
    });
  } catch {
    return {
      ok: false,
      status: 0,
      data: null,
      message: 'Cannot reach the server. Check your connection and try again.',
    };
  }

  let payload: unknown = null;
  const text = await response.text().catch(() => '');
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = null;
    }
  }

  const record =
    payload && typeof payload === 'object' && !Array.isArray(payload)
      ? (payload as Record<string, unknown>)
      : null;

  const message =
    typeof record?.error === 'string'
      ? record.error
      : typeof record?.message === 'string'
      ? record.message
      : response.ok
      ? ''
      : 'Request failed. Try again.';

  return {
    ok: response.ok,
    status: response.status,
    data: response.ok && payload !== null ? (payload as T) : null,
    message,
  };
}

export async function apiJson<T>(
  path: string,
  options: ApiOptions = {}
): Promise<T> {
  const result = await apiRequest<T>(path, options);
  if (!result.ok || result.data === null) {
    throw new ApiError(result.status || 500, result.message || 'Request failed. Try again.');
  }
  return result.data;
}

export function errorMessage(error: unknown): string {
  return error instanceof ApiError
    ? error.message
    : 'Something went wrong. Try again.';
}
