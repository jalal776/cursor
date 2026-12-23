import type { Metadata } from "next";
import Link from "next/link";

import { AccountPanel } from "@/components/features/account/account-panel";

export const metadata: Metadata = {
  title: "حساب کاربری",
  description: "نام، آواتار، موجودی کیف پول و تراکنش‌های حساب.",
  robots: { index: false, follow: true },
  openGraph: {
    title: "حساب کاربری",
    description: "نام، آواتار، موجودی کیف پول و تراکنش‌های حساب.",
    locale: "fa_IR",
    type: "website",
  },
};

export default function AccountPage() {
  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col gap-4 px-4 py-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-medium">حساب کاربری</h1>
        <Link href="/" className="text-sm text-muted-foreground">
          خانه
        </Link>
      </div>
      <AccountPanel />
    </main>
  );
}
