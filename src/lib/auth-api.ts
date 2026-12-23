export type AuthUser = {
  id: number;
  phone: string;
  hasPassword: boolean;
  fullName: string | null;
};

export type LoginResult = {
  user: AuthUser;
  passwordPrompt: { shouldShow: boolean };
};

export type SessionState =
  | { status: "signed-in"; user: AuthUser }
  | { status: "signed-out" }
  | { status: "blocked"; code: "ACCOUNT_SUSPENDED" | "ACCOUNT_DISABLED" }
  | { status: "unavailable" };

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

/** Load a CSRF cookie before the first mutating auth request. */
export async function ensureCsrf(): Promise<string> {
  const data = await api<{ token: string }>("/api/auth/csrf");
  if (!data.token) {
    throw new AuthApiError(500, "INTERNAL", null);
  }
  return data.token;
}

/** Current session from the HttpOnly cookie. 503 is not treated as logout. */
export async function readSession(): Promise<SessionState> {
  try {
    const data = await api<{ user: AuthUser }>("/api/auth/me");
    if (!data.user) {
      return { status: "signed-out" };
    }
    return { status: "signed-in", user: data.user };
  } catch (error) {
    if (!(error instanceof AuthApiError)) {
      return { status: "unavailable" };
    }
    if (error.code === "UNAUTHENTICATED" || error.status === 401) {
      return { status: "signed-out" };
    }
    if (error.code === "ACCOUNT_SUSPENDED" || error.code === "ACCOUNT_DISABLED") {
      return { status: "blocked", code: error.code };
    }
    if (error.code === "SERVICE_UNAVAILABLE" || error.status === 503) {
      return { status: "unavailable" };
    }
    return { status: "unavailable" };
  }
}

/** Password login. Does not create an account. */
export function loginWithPassword(phone: string, password: string): Promise<LoginResult> {
  return api<LoginResult>("/api/auth/login/password", {
    method: "POST",
    body: JSON.stringify({ phone, password }),
  });
}

/** Ask the API to send a login OTP. Success means accepted, not that the account exists. */
export function sendLoginOtp(phone: string, captchaToken?: string): Promise<{ accepted: boolean }> {
  return api<{ accepted: boolean }>("/api/auth/login/otp/send", {
    method: "POST",
    body: JSON.stringify(captchaToken ? { phone, captchaToken } : { phone }),
  });
}

/** Verify the login OTP. Creates an ACTIVE account when the phone is new. */
export function verifyLoginOtp(phone: string, code: string): Promise<LoginResult> {
  return api<LoginResult>("/api/auth/login/otp/verify", {
    method: "POST",
    body: JSON.stringify({ phone, code }),
  });
}

/** Set the first password on a fresh session. */
export function setPassword(newPassword: string): Promise<{ passwordSet: boolean }> {
  return api<{ passwordSet: boolean }>("/api/auth/password/set", {
    method: "POST",
    body: JSON.stringify({ newPassword }),
  });
}

/** Snooze the password prompt for 30 days. Closing the dialog does not call this. */
export function dismissPasswordPrompt(): Promise<{ dismissed: boolean }> {
  return api<{ dismissed: boolean }>("/api/auth/password/prompt-dismiss", {
    method: "POST",
    body: JSON.stringify({}),
  });
}

/** Start forgot-password. The API always accepts, even when the phone is unknown. */
export function requestPasswordReset(phone: string, captchaToken?: string): Promise<{ accepted: boolean }> {
  return api<{ accepted: boolean }>("/api/auth/password/forgot", {
    method: "POST",
    body: JSON.stringify(captchaToken ? { phone, captchaToken } : { phone }),
  });
}

/** Exchange a reset OTP for a short-lived reset token. Keep the token in memory only. */
export function verifyPasswordReset(phone: string, code: string): Promise<{ resetToken: string }> {
  return api<{ resetToken: string }>("/api/auth/password/reset", {
    method: "POST",
    body: JSON.stringify({ step: "verify", phone, code }),
  });
}

/** Confirm a new password. Does not sign the user in. */
export function confirmPasswordReset(resetToken: string, newPassword: string): Promise<{ reset: boolean }> {
  return api<{ reset: boolean }>("/api/auth/password/reset", {
    method: "POST",
    body: JSON.stringify({ step: "confirm", resetToken, newPassword }),
  });
}

/** End this browser session. Then refresh CSRF and show login. */
export function logout(): Promise<{ loggedOut: boolean }> {
  return api<{ loggedOut: boolean }>("/api/auth/logout", {
    method: "POST",
    body: JSON.stringify({}),
  });
}

/** Send a step-up OTP to the signed-in phone. */
export function sendStepUpOtp(): Promise<{ accepted: boolean }> {
  return api<{ accepted: boolean }>("/api/auth/step-up/otp/send", {
    method: "POST",
    body: JSON.stringify({}),
  });
}

/** Re-verify with OTP or password so a sensitive action can retry. */
export function verifyStepUp(
  input: { method: "otp"; code: string } | { method: "password"; password: string },
): Promise<{ verified: boolean }> {
  return api<{ verified: boolean }>("/api/auth/step-up/verify", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

/** Same-origin JSON request with cookies, CSRF on mutations, and one CSRF retry. */
async function api<T>(path: string, init: RequestInit = {}, retried = false): Promise<T> {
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
    response = await fetch(path, { ...init, method, headers, credentials: "include" });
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
