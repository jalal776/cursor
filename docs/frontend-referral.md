# Frontend guide: referral

The frontend referral page must talk to the existing auth/session API. The backend already stores referralCode and referredById on users; the UI only needs to send and display those values. There is no referral reward in this version.

Use the same origin, cookies, CSRF, and JSON envelope as login. Live contract: /docs and /api/v1/openapi.

## What the backend now exposes

Every signed-in user has:

- `referralCode`: 5-character Crockford Base32 invite code (`0123456789ABCDEFGHJKMNPQRSTVWXYZ`). Letters I, L, O, and U are never issued. Repeated characters are allowed, for example `AAAAA`.
- `referredById`: the inviter’s user id, or `null` if the account was created without a valid invite.

Public user objects now include `referralCode`:

```ts
type PublicUser = {
  id: number;
  phone: string;          // masked, e.g. "0912***6789"
  hasPassword: boolean;
  fullName: string | null;
  referralCode: string | null;
};
```

`GET /api/v1/auth/me`, password login, and OTP verify all return this shape. The backend fills a missing code on those reads, so after a successful login `referralCode` should be a 5-character string.

## 1. Capture the invite code before signup

A new account can name its inviter only during the first successful OTP verify.

- Read the invite from the URL, for example `?ref=A1B2C` or `/invite/A1B2C`.
- Keep it in memory or sessionStorage until OTP verify.
- Show an optional invite field on the OTP code screen. Prefill it from the captured value.
- Do not send `referralCode` on OTP send or on password login. Password login never creates an account and never applies a referral.

Suggested client check before submit:

- Trim spaces and hyphens.
- Accept lowercase.
- Length after cleanup: 5.
- Allowed characters: `0-9`, `A-Z` except `U`. The server also maps `I`/`L` → `1` and `O` → `0`.
- If the field is empty, omit `referralCode` entirely. Do not send `""`. The schema rejects an empty string as `INVALID_INPUT`.

## 2. Send the code on OTP verify

`POST /api/v1/auth/login/otp/verify`

```json
{
  "phone": "09123456789",
  "code": "123456",
  "referralCode": "a1b2c"
}
```

| Case | Backend behavior |
| --- | --- |
| New phone + valid code | Account is created and `referredById` is set. |
| New phone + invalid / unknown code | `400 REFERRAL_CODE_INVALID`. The OTP is not consumed, so the user can correct the code and retry with the same SMS. |
| Existing account + any `referralCode` | Login succeeds. The stored inviter is not changed. A bad code is ignored. |
| New phone + omitted code | Account is created with `referredById = null`. |

Self-invite is impossible for a brand-new phone, because that user does not exist yet. Unknown codes and malformed codes both return `REFERRAL_CODE_INVALID`. Do not tell the user whether the code exists.

After `200`, continue the normal OTP flow: honor `passwordPrompt.shouldShow`, then open the app.

## 3. Load the referral page from GET /api/v1/referrals

This is a session GET. Send `credentials: "include"`. CSRF is not required.

`200`:

```json
{
  "success": true,
  "data": {
    "referral": {
      "referralCode": "A1B2C",
      "referredById": null,
      "inviteCount": 3
    }
  }
}
```

Use this payload for the invite screen:

- Show `referralCode` as the user’s own code.
- Build the share link from that code, for example `https://<frontend-origin>/invite/A1B2C`.
- Show `inviteCount` as “friends invited”.
- `referredById` is only the inviter’s numeric id. The API does not return the inviter’s phone, name, or code. If the UI only needs “were you invited?”, treat `referredById !== null` as yes.

There is no endpoint that lists invited users.

| code | HTTP | UI |
| --- | --- | --- |
| `UNAUTHENTICATED` | 401 | Send the user to login. |
| `ACCOUNT_SUSPENDED` / `ACCOUNT_DISABLED` | 403 | Blocked-account screen. |
| `SERVICE_UNAVAILABLE` | 503 | Retry banner. Do not treat as logout. |

## 4. Update existing auth screens

These response bodies now include `referralCode`. Update TypeScript types and any user store:

- `POST /api/v1/auth/login/password` → `data.user.referralCode`
- `POST /api/v1/auth/login/otp/verify` → `data.user.referralCode`
- `GET /api/v1/auth/me` → `data.user.referralCode`

On app boot, keep using `GET /api/v1/auth/csrf` then `GET /api/v1/auth/me`. The referral page can then call `GET /api/v1/referrals`.

## 5. What the frontend should not do

- Do not invent or persist a referral code locally as the source of truth. Always read it from `/api/v1/auth/me` or `/api/v1/referrals`.
- Do not try to attach a referrer after the account already exists. There is no “apply invite later” API.
- Do not show rewards, wallet credit, or commission. This backend version only stores the relationship and the invite count.
- Do not call the API from another origin. Cookies and CSRF still require one public origin with `APP_URL`.

## Suggested invite flow

```
Visitor opens /invite/A1B2C
  → save ref
  → login with OTP
  → POST /api/v1/auth/login/otp/verify { phone, code, referralCode: "A1B2C" }
  → if REFERRAL_CODE_INVALID, keep the OTP screen and let them edit the code
  → after login, GET /api/v1/referrals for their own code and inviteCount
```

## Frontend checklist

- Public user type includes `referralCode`.
- Invite code is captured from the URL and kept until OTP verify.
- OTP verify sends optional `referralCode`; empty values are omitted.
- `REFERRAL_CODE_INVALID` is mapped in the OTP UI and does not force a new SMS by itself.
- Existing users can still log in if a leftover invite code is present.
- Referral page loads `GET /api/v1/referrals` with credentials.
- Share UI uses the server `referralCode`, not a client-generated value.
- Invite count comes from `inviteCount`.
- No reward UI is wired to this API yet.
