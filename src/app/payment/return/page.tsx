import type { Metadata } from "next";

import { PaymentReceipt } from "@/components/features/wallet/payment-receipt";

export const metadata: Metadata = {
  title: "نتیجه پرداخت",
  description: "نتیجه شارژ کیف پول، مبلغ، و مشخصات پرداخت‌کننده.",
  robots: { index: false, follow: true },
  openGraph: {
    title: "نتیجه پرداخت",
    description: "نتیجه شارژ کیف پول، مبلغ، و مشخصات پرداخت‌کننده.",
    locale: "fa_IR",
    type: "website",
  },
};

export default function PaymentReturnPage() {
  return (
    <main className="mx-auto flex w-full max-w-lg flex-1 flex-col gap-4 px-4 py-6">
      <h1 className="text-xl font-medium">نتیجه پرداخت</h1>
      <PaymentReceipt />
    </main>
  );
}
