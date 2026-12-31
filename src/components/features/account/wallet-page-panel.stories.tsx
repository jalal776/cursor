import preview from "../../../../.storybook/preview";

import { WalletPagePanel } from "./wallet-page-panel";

const meta = preview.meta({
  title: "Features/WalletPagePanel",
  component: WalletPagePanel,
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
