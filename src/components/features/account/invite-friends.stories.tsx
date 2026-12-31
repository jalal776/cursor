import { expect, within } from "storybook/test";

import preview from "../../../../.storybook/preview";

import { InviteFriends } from "./invite-friends";

const meta = preview.meta({
  title: "Features/InviteFriends",
  component: InviteFriends,
  parameters: { layout: "padded" },
});

export const Ready = meta.story({
  args: {
    initialReferral: {
      referralCode: "A1B2C",
      referredById: null,
      inviteCount: 3,
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByLabelText("کد دعوت")).toHaveValue("A1B2C");
    await expect(canvas.getByText("دوستان دعوت‌شده: ۳")).toBeVisible();
  },
});

export const Invited = meta.story({
  args: {
    initialReferral: {
      referralCode: "K9M2P",
      referredById: 12,
      inviteCount: 0,
    },
  },
});
