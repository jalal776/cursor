import preview from "../../../../.storybook/preview";

import { FoundationPreview } from "./foundation-preview";

const meta = preview.meta({
  title: "Features/FoundationPreview",
  component: FoundationPreview,
  parameters: { layout: "fullscreen" },
});

export const Persian = meta.story({
  render: () => (
    <div className="p-6">
      <FoundationPreview />
    </div>
  ),
});
