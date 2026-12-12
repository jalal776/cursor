import preview from "../../../.storybook/preview";

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./select";

const meta = preview.meta({
  title: "Atoms/Select",
  component: Select,
});

export const Persian = meta.story({
  render: () => (
    <Select defaultValue="tehran" items={{ tehran: "تهران", isfahan: "اصفهان" }}>
      <SelectTrigger className="w-48">
        <SelectValue placeholder="انتخاب شهر" />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="tehran">تهران</SelectItem>
        <SelectItem value="isfahan">اصفهان</SelectItem>
      </SelectContent>
    </Select>
  ),
});
