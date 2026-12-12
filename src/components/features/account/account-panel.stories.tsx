import { expect, userEvent, within } from "storybook/test";

import preview from "../../../../.storybook/preview";

import type { Account } from "@/lib/account-store";

import { AccountPanel } from "./account-panel";

const sample: Account = {
  phone: "09123456789",
  name: "سارا",
  avatarDataUrl: null,
  balanceRial: 1_650_000,
  transactions: [
    {
      id: "sample-deposit-today",
      type: "deposit",
      amountRial: 100_000,
      createdAt: "2026-12-11T07:15:00.000Z",
    },
    {
      id: "sample-deposit-120",
      type: "deposit",
      amountRial: 1_200_000,
      createdAt: "2026-12-10T08:30:00.000Z",
    },
    {
      id: "sample-withdraw-35",
      type: "withdraw",
      amountRial: 350_000,
      createdAt: "2026-12-09T15:10:00.000Z",
    },
    {
      id: "sample-deposit-50",
      type: "deposit",
      amountRial: 500_000,
      createdAt: "2026-12-08T11:00:00.000Z",
    },
    {
      id: "sample-withdraw-azr",
      type: "withdraw",
      amountRial: 50_000,
      createdAt: "2026-12-01T09:00:00.000Z",
    },
    {
      id: "sample-deposit-dey",
      type: "deposit",
      amountRial: 250_000,
      createdAt: "2026-01-10T08:00:00.000Z",
    },
  ],
};

const meta = preview.meta({
  title: "Features/AccountPanel",
  component: AccountPanel,
  parameters: { layout: "padded" },
});

export const WithBalance = meta.story({
  args: { initialAccount: sample },
});

export const WithdrawBankLogo = meta.story({
  args: { initialAccount: sample },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: "برداشت وجه" }));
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
  },
});
