export class AuthApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly retryAfter: string | null;

  constructor(status: number, code: string, retryAfter: string | null) {
    super(code);
    this.name = "AuthApiError";
    this.status = status;
    this.code = code;
    this.retryAfter = retryAfter;
  }
}

/** Official backend prefix. Local image and session routes stay outside this helper. */
const API_PREFIX = "/api/v1";

type JsonEnvelope = {
  success?: boolean;
  code?: string;
  data?: unknown;
};

/** Read the readable CSRF cookie, including the production __Host- name. */
export function csrfFromCookie(): string | null {
  if (typeof document === "undefined") {
    return null;
  }
  const match = document.cookie.match(/(?:^|; )(?:csrf|__Host-csrf)=([^;]*)/);
  return match ? decodeURIComponent(match[1]) : null;
}

/** Seconds from Retry-After, or the fallback when the header is missing. */
export function retryAfterSeconds(value: string | null, fallback = 60): number {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return fallback;
  }
  return Math.ceil(parsed);
}

/** Load a CSRF cookie before the first mutating request. */
export async function ensureCsrf(): Promise<string> {
  const data = await api<{ token: string }>("/api/v1/auth/csrf");
  if (!data.token) {
    throw new AuthApiError(500, "INTERNAL", null);
  }
  return data.token;
}

/** Same-origin JSON request with cookies, CSRF on mutations, and one CSRF retry. */
export async function api<T>(path: string, init: RequestInit = {}, retried = false): Promise<T> {
  const method = (init.method ?? "GET").toUpperCase();
  const headers = new Headers(init.headers);
  if (method !== "GET" && method !== "HEAD") {
    const token = csrfFromCookie() ?? (await ensureCsrf());
    headers.set("x-csrf-token", token);
    if (init.body && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }
  }

  let response: Response;
  try {
    response = await fetch(versionedApiPath(path), { ...init, method, headers, credentials: "include" });
  } catch {
    throw new AuthApiError(503, "SERVICE_UNAVAILABLE", null);
  }

  const json = (await response.json().catch(() => null)) as JsonEnvelope | null;
  if (!response.ok || json?.success === false) {
    const code = typeof json?.code === "string" ? json.code : "INTERNAL";
    if (code === "CSRF_REJECTED" && !retried) {
      await ensureCsrf();
      return api<T>(path, init, true);
    }
    throw new AuthApiError(response.status, code, response.headers.get("Retry-After"));
  }

  return (json?.data ?? {}) as T;
}

/** Map a backend path onto /api/v1 without doubling an already versioned path. */
function versionedApiPath(path: string): string {
  if (path === API_PREFIX || path.startsWith(`${API_PREFIX}/`)) {
    return path;
  }
  if (path.startsWith("/api/")) {
    return `${API_PREFIX}${path.slice("/api".length)}`;
  }
  return path;
}
