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
      options: ["default", "secondary", "destructive", "outline", "ghost", "link"],
    },
  },
});

export const Playground = meta.story({});
