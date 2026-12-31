import { expect, within } from "storybook/test";

import preview from "../../../../.storybook/preview";

import type { Account } from "@/lib/account-store";
import type { ReferralInfo } from "@/lib/referral-api";
import type { WalletSnapshot } from "@/lib/wallet-api";

import { AccountPanel } from "./account-panel";

const sample: Account = {
  phone: "09123456789",
  name: "سارا",
  avatarDataUrl: null,
  balanceRial: 0,
  transactions: [],
};

const sampleReferral: ReferralInfo = {
  referralCode: "A1B2C",
  referredById: null,
  inviteCount: 3,
};

const fundedWallet: WalletSnapshot = {
  wallets: [
    { id: 1, displayName: "کیف پول شخصی", role: "owner" },
    { id: 2, displayName: "کیف سفر", role: "owner" },
  ],
  selectedId: 1,
  balance: { teamId: 1, available: "1650000", restricted: "0" },
  transactions: [
    {
      id: 15,
      type: "GatewayCredit",
      amount: "100000",
      availableBalanceAfter: "1650000",
      restrictedBalanceAfter: "0",
      gatewayAttemptId: 42,
      createdAt: "2026-11-01T07:15:00.000Z",
    },
  ],
  refunds: [],
};

const meta = preview.meta({
  title: "Features/AccountPanel",
  component: AccountPanel,
  parameters: { layout: "padded" },
});

export const WithBalance = meta.story({
  args: { initialAccount: sample, initialWallet: fundedWallet, initialReferral: sampleReferral },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByText("۰۹۱۲ ۳۴۵ ۶۷۸۹")).toBeNull();
    await expect(canvas.getByLabelText("نام")).toBeVisible();
    await expect(canvas.getByText("۲ کیف پول")).toBeVisible();
    await expect(canvas.queryByText(/موجودی قابل برداشت/)).toBeNull();
  },
});

export const Empty = meta.story({
  args: {
    initialAccount: {
      phone: "09123456789",
      name: "",
      avatarDataUrl: null,
      balanceRial: 0,
      transactions: [],
    },
    initialWallet: {
      wallets: [],
      selectedId: null,
      balance: null,
      transactions: [],
      refunds: [],
    },
    initialReferral: sampleReferral,
  },
});
