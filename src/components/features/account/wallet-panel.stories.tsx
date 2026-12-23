import preview from "../../../../.storybook/preview";

import { WalletPanel } from "./wallet-panel";

const meta = preview.meta({
  title: "Features/WalletPanel",
  component: WalletPanel,
  parameters: { layout: "padded" },
});

export const Funded = meta.story({
  args: {
    initialWallet: {
      wallets: [
        { id: 1, displayName: "کیف پول شخصی", role: "owner" },
        { id: 2, displayName: "کیف سفر", role: "owner" },
      ],
      selectedId: 1,
      balance: { teamId: 1, available: "150000", restricted: "0" },
      transactions: [
        {
          id: 15,
          type: "GatewayCredit",
          amount: "150000",
          availableBalanceAfter: "150000",
          restrictedBalanceAfter: "0",
          gatewayAttemptId: 42,
          createdAt: "2026-12-23T07:00:00.000Z",
        },
      ],
      refunds: [],
    },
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
