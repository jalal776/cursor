import { api } from "@/lib/api-client";

export type ReferralInfo = {
  referralCode: string;
  referredById: number | null;
  inviteCount: number;
};

/** Signed-in invite code, inviter id, and invite count. CSRF is not required. */
export async function readReferral(): Promise<ReferralInfo> {
  const data = await api<{ referral?: Partial<ReferralInfo> }>("/api/v1/referrals");
  const referral = data.referral ?? {};
  return {
    referralCode: typeof referral.referralCode === "string" ? referral.referralCode : "",
    referredById: typeof referral.referredById === "number" ? referral.referredById : null,
    inviteCount: typeof referral.inviteCount === "number" && referral.inviteCount >= 0 ? Math.trunc(referral.inviteCount) : 0,
  };
}
