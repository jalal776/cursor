import preview from "../../../.storybook/preview";

import { Badge } from "./badge";

const meta = preview.meta({
  title: "Atoms/Badge",
  component: Badge,
  args: {
    children: "جدید",
    variant: "default",
  },
  argTypes: {
    variant: {
      control: "select",
      options: ["default", "secondary", "destructive", "positive", "outline", "ghost", "link"],
    },
  },
});

export const Playground = meta.story({});

export const Positive = meta.story({
  args: { children: "موفق", variant: "positive" },
});
