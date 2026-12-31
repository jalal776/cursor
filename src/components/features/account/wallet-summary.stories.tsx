import { expect, within } from "storybook/test";

import preview from "../../../../.storybook/preview";

import { WalletSummary } from "./wallet-summary";

const meta = preview.meta({
  title: "Features/WalletSummary",
  component: WalletSummary,
  parameters: { layout: "padded" },
});

export const Funded = meta.story({
  args: {
    initialWallet: {
      wallets: [
        { id: 1, displayName: "کیف جلال", role: "owner" },
        { id: 2, displayName: "کیف سفر", role: "owner" },
        { id: 3, displayName: "کیف خانه", role: "owner" },
      ],
      selectedId: 1,
      balance: { teamId: 1, available: "1250000", restricted: "0" },
      transactions: [],
      refunds: [],
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText("۳ کیف پول")).toBeVisible();
    await expect(canvas.queryByText(/موجودی/)).toBeNull();
    await expect(canvas.queryByText("کیف جلال")).toBeNull();
  },
});

export const Empty = meta.story({
  args: {
    initialWallet: {
      wallets: [],
      selectedId: null,
      balance: null,
      transactions: [],
      refunds: [],
    },
  },
});
