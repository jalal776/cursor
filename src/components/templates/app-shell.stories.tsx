import preview from "../../../.storybook/preview";

import { AppShell } from "./app-shell";

const meta = preview.meta({
  title: "Templates/AppShell",
  component: AppShell,
  parameters: { layout: "fullscreen" },
});

export const Default = meta.story({
  render: () => (
    <AppShell>
      <p className="text-sm text-muted-foreground">محتوای صفحه این‌جا قرار می‌گیرد.</p>
    </AppShell>
  ),
});
