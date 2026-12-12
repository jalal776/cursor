"use client";

import { ArrowRightIcon, LoaderCircleIcon } from "lucide-react";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

/** Interactive sample of the RTL foundation for visual checks. */
export function FoundationPreview() {
  const [dark, setDark] = useState(false);
  const [email, setEmail] = useState("");
  const emailInvalid = email.length > 0 && !email.includes("@");

  function toggleTheme() {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight">نمونه رابط فارسی</h1>
          <p className="text-sm text-muted-foreground">
            متن فارسی کنار English و عدد ۱۲۳۴۵. جهت پیش‌فرض راست‌به‌چپ است.
          </p>
        </div>
        <Button variant="outline" onClick={toggleTheme}>
          {dark ? "حالت روشن" : "حالت تیره"}
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>اقدام‌ها</CardTitle>
          <CardDescription>دکمه، نشان و آیکون جهت‌دار</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-3">
          <Button>ذخیره</Button>
          <Button variant="secondary">انصراف</Button>
          <Button variant="destructive">حذف</Button>
          <Button disabled>
            <LoaderCircleIcon className="animate-spin" />
            در حال ذخیره
          </Button>
          <Badge>جدید</Badge>
          <Badge variant="outline">۱۲ تومان</Badge>
          <Tooltip>
            <TooltipTrigger render={<Button variant="outline" />}>
              ادامه
              <ArrowRightIcon className="rtl:rotate-180" />
            </TooltipTrigger>
            <TooltipContent>راهنما به فارسی</TooltipContent>
          </Tooltip>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>فرم</CardTitle>
          <CardDescription>ورودی، انتخاب، و وضعیت خطا</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-5 sm:grid-cols-2">
          <Field data-invalid={emailInvalid || undefined}>
            <FieldLabel htmlFor="email">ایمیل</FieldLabel>
            <Input
              id="email"
              type="email"
              placeholder="name@example.com"
              value={email}
              aria-invalid={emailInvalid}
              onChange={(event) => setEmail(event.target.value)}
            />
            {emailInvalid ? <FieldError>ایمیل معتبر نیست.</FieldError> : null}
          </Field>

          <Field>
            <FieldLabel>شهر</FieldLabel>
            <Select
              defaultValue="tehran"
              items={{ tehran: "تهران", isfahan: "اصفهان", shiraz: "شیراز" }}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="انتخاب شهر" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="tehran">تهران</SelectItem>
                <SelectItem value="isfahan">اصفهان</SelectItem>
                <SelectItem value="shiraz">شیراز</SelectItem>
              </SelectContent>
            </Select>
          </Field>

          <Field orientation="horizontal">
            <Checkbox id="news" />
            <FieldLabel htmlFor="news">خبرنامه را می‌خواهم</FieldLabel>
          </Field>

          <Field orientation="horizontal">
            <Switch id="alerts" defaultChecked />
            <FieldLabel htmlFor="alerts">اعلان‌ها</FieldLabel>
          </Field>
        </CardContent>
      </Card>

      <div className="flex flex-wrap gap-3">
        <Dialog>
          <DialogTrigger render={<Button variant="outline" />}>پنجره گفتگو</DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>جزئیات سفارش</DialogTitle>
              <DialogDescription>
                این محتوا داخل پورتال است و باید راست‌به‌چپ بماند. مبلغ: 120,000 تومان.
              </DialogDescription>
            </DialogHeader>
          </DialogContent>
        </Dialog>

        <DropdownMenu>
          <DropdownMenuTrigger render={<Button variant="outline" />}>منو</DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem>پروفایل</DropdownMenuItem>
            <DropdownMenuItem>
              مرحله بعد
              <ArrowRightIcon className="rtl:rotate-180" />
            </DropdownMenuItem>
            <DropdownMenuItem>خروج</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}
