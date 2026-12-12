import { ArrowRightIcon } from "lucide-react";

import preview from "../../../.storybook/preview";

import { Button } from "./button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "./dropdown-menu";

const meta = preview.meta({
  title: "Atoms/DropdownMenu",
  component: DropdownMenu,
});

export const Persian = meta.story({
  render: () => (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="outline" />}>منو</DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuItem>پروفایل</DropdownMenuItem>
        <DropdownMenuItem>
          مرحله بعد
          <ArrowRightIcon className="rtl:rotate-180" />
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  ),
});
