import preview from "../../../../.storybook/preview";

import { PaymentReturn } from "./payment-return";

const meta = preview.meta({
  title: "Features/PaymentReturn",
  component: PaymentReturn,
  parameters: { layout: "padded" },
});

export const Idle = meta.story({});
