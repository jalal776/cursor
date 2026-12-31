import { api, AuthApiError } from "@/lib/api-client";

export { AuthApiError, csrfFromCookie, ensureCsrf, retryAfterSeconds } from "@/lib/api-client";

export type AuthUser = {
  id: number;
  phone: string;
  hasPassword: boolean;
  fullName: string | null;
  referralCode: string | null;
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

/** Current session from the HttpOnly cookie. 503 is not treated as logout. */
export async function readSession(): Promise<SessionState> {
  try {
    const data = await api<{ user: AuthUser }>("/api/v1/auth/me");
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
  return api<LoginResult>("/api/v1/auth/login/password", {
    method: "POST",
    body: JSON.stringify({ phone, password }),
  });
}

/** Ask the API to send a login OTP. Success means accepted, not that the account exists. */
export function sendLoginOtp(phone: string, captchaToken?: string): Promise<{ accepted: boolean }> {
  return api<{ accepted: boolean }>("/api/v1/auth/login/otp/send", {
    method: "POST",
    body: JSON.stringify(captchaToken ? { phone, captchaToken } : { phone }),
  });
}

/** Verify the login OTP. Creates an ACTIVE account when the phone is new. */
export function verifyLoginOtp(phone: string, code: string, referralCode?: string | null): Promise<LoginResult> {
  const body = referralCode ? { phone, code, referralCode } : { phone, code };
  return api<LoginResult>("/api/v1/auth/login/otp/verify", {
    method: "POST",
    body: JSON.stringify(body),
  });
}

/** Set the first password on a fresh session. */
export function setPassword(newPassword: string): Promise<{ passwordSet: boolean }> {
  return api<{ passwordSet: boolean }>("/api/v1/auth/password/set", {
    method: "POST",
    body: JSON.stringify({ newPassword }),
  });
}

/** Snooze the password prompt for 30 days. Closing the dialog does not call this. */
export function dismissPasswordPrompt(): Promise<{ dismissed: boolean }> {
  return api<{ dismissed: boolean }>("/api/v1/auth/password/prompt-dismiss", {
    method: "POST",
    body: JSON.stringify({}),
  });
}

/** Start forgot-password. The API always accepts, even when the phone is unknown. */
export function requestPasswordReset(phone: string, captchaToken?: string): Promise<{ accepted: boolean }> {
  return api<{ accepted: boolean }>("/api/v1/auth/password/forgot", {
    method: "POST",
    body: JSON.stringify(captchaToken ? { phone, captchaToken } : { phone }),
  });
}

/** Exchange a reset OTP for a short-lived reset token. Keep the token in memory only. */
export function verifyPasswordReset(phone: string, code: string): Promise<{ resetToken: string }> {
  return api<{ resetToken: string }>("/api/v1/auth/password/reset", {
    method: "POST",
    body: JSON.stringify({ step: "verify", phone, code }),
  });
}

/** Confirm a new password. Does not sign the user in. */
export function confirmPasswordReset(resetToken: string, newPassword: string): Promise<{ reset: boolean }> {
  return api<{ reset: boolean }>("/api/v1/auth/password/reset", {
    method: "POST",
    body: JSON.stringify({ step: "confirm", resetToken, newPassword }),
  });
}

/** End this browser session. Then refresh CSRF and show login. */
export function logout(): Promise<{ loggedOut: boolean }> {
  return api<{ loggedOut: boolean }>("/api/v1/auth/logout", {
    method: "POST",
    body: JSON.stringify({}),
  });
}

/** Send a step-up OTP to the signed-in phone. */
export function sendStepUpOtp(): Promise<{ accepted: boolean }> {
  return api<{ accepted: boolean }>("/api/v1/auth/step-up/otp/send", {
    method: "POST",
    body: JSON.stringify({}),
  });
}

/** Re-verify with OTP or password so a sensitive action can retry. */
export function verifyStepUp(
  input: { method: "otp"; code: string } | { method: "password"; password: string },
): Promise<{ verified: boolean }> {
  return api<{ verified: boolean }>("/api/v1/auth/step-up/verify", {
    method: "POST",
    body: JSON.stringify(input),
  });
}
