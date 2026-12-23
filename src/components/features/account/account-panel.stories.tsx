import { expect, userEvent, within } from "storybook/test";

import preview from "../../../../.storybook/preview";

import type { Account } from "@/lib/account-store";
import type { WalletSnapshot } from "@/lib/wallet-api";

import { AccountPanel } from "./account-panel";

const sample: Account = {
  phone: "09123456789",
  name: "سارا",
  avatarDataUrl: null,
  balanceRial: 0,
  transactions: [],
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
  args: { initialAccount: sample, initialWallet: fundedWallet },
});

export const RefundBankLogo = meta.story({
  args: { initialAccount: sample, initialWallet: fundedWallet },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "درخواست بازپرداخت" }));
    const dialog = within(document.body);
    const card = await dialog.findByLabelText("شماره کارت");
    await userEvent.type(card, "6037991234567890");
    await expect(dialog.getByRole("img", { name: "بانک ملی ایران" })).toBeVisible();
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
  },
});
