import preview from "../../../.storybook/preview";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./card";

const meta = preview.meta({
  title: "Atoms/Card",
  component: Card,
});

export const Persian = meta.story({
  render: () => (
    <Card className="w-80">
      <CardHeader>
        <CardTitle>سفارش ۱۲۳۴</CardTitle>
        <CardDescription>پرداخت در تهران، مبلغ 120,000 تومان</CardDescription>
      </CardHeader>
      <CardContent className="text-sm">وضعیت: در انتظار تأیید</CardContent>
    </Card>
  ),
});
