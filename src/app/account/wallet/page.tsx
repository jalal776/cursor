import type { Metadata } from "next";
import Link from "next/link";

import { WalletPagePanel } from "@/components/features/account/wallet-page-panel";

export const metadata: Metadata = {
  title: "کیف پول",
  description: "موجودی، شارژ، تراکنش‌ها و بازپرداخت کیف پول.",
  robots: { index: false, follow: true },
  openGraph: {
    title: "کیف پول",
    description: "موجودی، شارژ، تراکنش‌ها و بازپرداخت کیف پول.",
    locale: "fa_IR",
    type: "website",
  },
};

export default function AccountWalletPage() {
  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col gap-4 px-4 py-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-medium">کیف پول</h1>
        <Link href="/account" className="text-sm text-muted-foreground">
          حساب
        </Link>
      </div>
      <WalletPagePanel />
    </main>
  );
}
