import preview from "../../../../.storybook/preview";

import { InviteLanding } from "./invite-landing";

const meta = preview.meta({
  title: "Features/InviteLanding",
  component: InviteLanding,
  parameters: { layout: "padded" },
});

export const WithCode = meta.story({
  args: { params: Promise.resolve({ code: "A1B2C" }) },
});
