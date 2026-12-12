import { LoaderCircleIcon } from "lucide-react";

import preview from "../../../.storybook/preview";

import { Button } from "./button";

const meta = preview.meta({
  title: "Atoms/Button",
  component: Button,
  args: {
    children: "ذخیره",
    variant: "default",
    size: "default",
    disabled: false,
  },
  argTypes: {
    variant: {
      control: "select",
      options: ["default", "outline", "secondary", "ghost", "destructive", "link"],
    },
    size: {
      control: "select",
      options: ["xs", "sm", "default", "lg"],
    },
  },
});

export const Playground = meta.story({});

export const Disabled = meta.story({
  args: { disabled: true },
});

export const Loading = meta.story({
  args: { disabled: true },
  render: (args) => (
    <Button {...args}>
      <LoaderCircleIcon className="animate-spin" />
      در حال ذخیره
    </Button>
  ),
});
