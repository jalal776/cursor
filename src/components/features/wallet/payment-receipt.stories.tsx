import preview from "../../../../.storybook/preview";

import { PaymentReceipt } from "./payment-receipt";

const meta = preview.meta({
  title: "Features/PaymentReceipt",
  component: PaymentReceipt,
  parameters: { layout: "padded" },
});

const charge = {
  attemptId: 42,
  amountRial: "1250000",
  description: "شارژ کیف پول",
  walletId: 3,
  walletName: "کیف جلال",
};

export const Paid = meta.story({
  args: {
    initialReceipt: {
      kind: "receipt",
      result: { payment: "success", code: "OK" },
      charge,
      payerName: "سارا",
      payerPhone: "09163618123",
      credit: {
        id: 15,
        type: "GatewayCredit",
        amount: "1250000",
        availableBalanceAfter: "2500000",
        restrictedBalanceAfter: "0",
        gatewayAttemptId: 42,
        createdAt: "2026-12-27T08:14:00.000Z",
      },
    },
  },
});

export const Failed = meta.story({
  args: {
    initialReceipt: {
      kind: "receipt",
      result: { payment: "failed", code: "PAYMENT_NOT_VERIFIED" },
      charge,
      payerName: "سارا",
      payerPhone: "09163618123",
      credit: null,
    },
  },
});

export const Unconfirmed = meta.story({
  args: {
    initialReceipt: {
      kind: "receipt",
      result: { payment: "success", code: "OK" },
      charge,
      payerName: "سارا",
      payerPhone: "0916***8123",
      credit: null,
    },
  },
});

export const Empty = meta.story({
  args: {
    initialReceipt: {
      kind: "receipt",
      result: null,
      charge: null,
      payerName: "",
      payerPhone: "",
      credit: null,
    },
  },
});
