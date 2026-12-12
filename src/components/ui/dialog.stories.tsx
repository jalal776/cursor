import preview from "../../../.storybook/preview";

import { Button } from "./button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "./dialog";

const meta = preview.meta({
  title: "Atoms/Dialog",
  component: Dialog,
});

export const Persian = meta.story({
  render: () => (
    <Dialog>
      <DialogTrigger render={<Button variant="outline" />}>باز کردن</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>جزئیات سفارش</DialogTitle>
          <DialogDescription>این پنجره از پورتال باز می‌شود و باید راست‌به‌چپ بماند.</DialogDescription>
        </DialogHeader>
      </DialogContent>
    </Dialog>
  ),
});
