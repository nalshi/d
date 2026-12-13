export class ApiError extends Error {
  status: number;
  code?: string;
  fieldErrors?: Record<string, string>;
  data?: unknown;

  constructor(
    message: string,
    status: number,
    options?: { code?: string; fieldErrors?: Record<string, string>; data?: unknown }
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = options?.code;
    this.fieldErrors = options?.fieldErrors;
    this.data = options?.data;
  }
}

let csrfTokenStore: string | null = null;

export function setCsrfToken(token: string | null): void {
  csrfTokenStore = token;
}

export function getCsrfToken(): string | null {
  return csrfTokenStore;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const method = (options.method || 'GET').toUpperCase();
  const headers = new Headers(options.headers || {});

  if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method) && csrfTokenStore) {
    headers.set('X-CSRF-Token', csrfTokenStore);
  }

  const response = await fetch(path, {
    ...options,
    method,
    headers,
    credentials: 'include',
  });

  const contentType = response.headers.get('Content-Type') || '';
  const payload = contentType.includes('application/json')
    ? await response.json().catch(() => null)
    : null;

  if (!response.ok) {
    const message =
      (payload && typeof payload.error === 'string' && payload.error) ||
      'تعذر تنفيذ الطلب، يرجى المحاولة مرة أخرى';
    throw new ApiError(message, response.status, {
      code: payload?.code,
      fieldErrors: payload?.fieldErrors,
      data: payload,
    });
  }

  return payload as T;
}
