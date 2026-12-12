# پایه رابط کاربری

پروژهٔ Next.js با App Router، TypeScript، Tailwind CSS و shadcn/ui. جهت پیش‌فرض راست‌به‌چپ و زبان صفحه فارسی است. کامپوننت‌های shadcn با استایل `base-nova` و `rtl: true` ساخته شده‌اند تا کلاس‌های فیزیکی هنگام نصب به معادل منطقی تبدیل شوند.

ابزار محلی Node و pnpm، اگر روی سیستم نصب نباشد، در `.tools/node` است و جزو مخزن نیست.

## دستورات

از ریشهٔ پروژه، با pnpm:

```bash
pnpm dev
pnpm storybook
pnpm typecheck
pnpm lint
pnpm build
pnpm build-storybook
```

اگر `pnpm` در PATH نیست، از `.tools/node/pnpm.exe` استفاده کنید.

## مسیرها

- `/` خانه
- `/login` ورود با شماره موبایل و کد یک‌بارمصرف. این مسیر `noindex` است.
- `/account` حساب کاربری بعد از ورود: نام، آواتار، موجودی و تراکنش‌ها. این مسیر `noindex` است.

## لایه‌ها

وابستگی فقط از بالا به پایین است.

- `src/app`: مسیرها و چیدمان ریشه
- `src/components/features`: منطق و UI مخصوص یک قابلیت
- `src/components/templates`: قاب صفحه بدون منطق دامنه. نمونه: `AppShell`
- `src/components/organisms`: بخش‌های کامل رابط، وقتی واقعاً لازم شوند
- `src/components/molecules`: ترکیب کوچک چند جزء
- `src/components/atoms`: پوشش پروژه روی یک جزء، فقط وقتی رفتار تازه‌ای لازم است
- `src/components/ui`: خروجی CLI شادسی‌ان. اینجا کپی نمی‌شود
- `src/lib`: ابزارهای مشترک

جزء را فقط وقتی در لایهٔ بالاتر می‌گذاریم که معنای مخصوص پروژه داشته باشد. استوری‌ها کنار همان فایل هستند و عنوان‌شان لایه را نشان می‌دهد، حتی اگر فایل داخل `ui/` بماند.

## راست‌به‌چپ

`components.json` مقدار `rtl` را true دارد. ریشهٔ سند `lang="fa"` و `dir="rtl"` است و `DirectionProvider` جهت را به کامپوننت‌های Base UI می‌دهد. فونت وزیرمتن متغیر `--font-sans` را پر می‌کند.

جزئیات پورتال، آیکون و استثناها در [docs/rtl-shadcn.md](docs/rtl-shadcn.md) است.

## کامپوننت تازه

```bash
pnpm dlx shadcn@latest add <name>
```

CLI با توجه به `rtl: true` کلاس‌ها را تبدیل می‌کند. بعد از تغییر ظاهر یا رفتار یک جزء، استوری همان جزء را به‌روز کنید.

## استوری

فایل `*.stories.tsx` را کنار جزء بگذارید و از `preview.meta` استفاده کنید. پیش‌فرض Storybook راست‌به‌چپ و روشن است. نوار ابزار جهت (RTL/LTR) و زمینه (روشن/تیره) را عوض می‌کند.

```bash
pnpm storybook
```
