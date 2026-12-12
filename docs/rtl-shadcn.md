# راست‌به‌چپ در shadcn

این پروژه از تبدیل رسمی CLI استفاده می‌کند، نه فقط از `direction: rtl` در CSS.

## نصب

`components.json` باید `"rtl": true` و `"style": "base-nova"` داشته باشد. تبدیل خودکار فقط برای استایل‌های جدید (`base-nova` و مشابه) است.

کامپوننت جدید:

```bash
pnpm dlx shadcn@latest add <name>
```

اگر جزئی قبل از روشن شدن RTL اضافه شده باشد:

```bash
pnpm dlx shadcn@latest migrate rtl
```

این دستور `rtl` را true می‌کند و کلاس‌هایی مثل `ml-4` و `text-left` را به `ms-4` و `text-start` تبدیل می‌کند. آیکون‌های پشتیبانی‌شده کلاس `rtl:rotate-180` می‌گیرند. انیمیشن `slide-in-from-right` به `slide-in-from-end` تبدیل می‌شود.

## اپ

- `<html lang="fa" dir="rtl">`
- `DirectionProvider` با `direction="rtl"` دور کل برنامه
- فونت Vazirmatn با زیرمجموعه‌های `arabic` و `latin` روی `--font-sans`

## پورتال‌ها

`tw-animate-css` هنوز انیمیشن‌های منطقی را درست اعمال نمی‌کند. برای همین `dir` روی محتوای پورتال Dialog، Dropdown Menu، Select و Tooltip از `useDirection()` خوانده می‌شود. اگر جزء پورتال جدیدی اضافه شد و انیمیشن جهتش غلط بود، همین `dir` را روی عنصر پورتال بگذارید.

## آیکون جهت‌دار

آیکونی که جهت حرکت را نشان می‌دهد این کلاس را می‌گیرد:

```tsx
<ArrowLeftIcon className="rtl:rotate-180" />
```

## استثناهای CLI

این جزءها را CLI به‌طور کامل مهاجرت نمی‌دهد. اگر بعداً اضافه شدند، بخش RTL همان جزء در مستند shadcn را هم اعمال کنید:

- Calendar
- Pagination
- Sidebar

تقویم جلالی، ساعت تهران و تبدیل ریال به تومان قانون محصول هستند و در این پایه پیاده‌سازی نشده‌اند.
