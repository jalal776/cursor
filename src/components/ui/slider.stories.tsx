import preview from "../../../.storybook/preview";

import { Slider } from "./slider";

const meta = preview.meta({
  title: "Atoms/Slider",
  component: Slider,
  args: {
    defaultValue: [40],
    min: 0,
    max: 100,
    step: 1,
    "aria-label": "نمونه",
  },
});

export const Playground = meta.story({});
