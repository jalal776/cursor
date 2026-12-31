"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { readSession } from "@/lib/auth-api";
import { formatIranMobileInput } from "@/lib/iran-mobile";
import { formatTomanFromRialString, parseRialString } from "@/lib/money";
import {
  capturePaymentResult,
  clearPaymentReceipt,
  readPendingCharge,
  type PaymentResult,
  type PendingCharge,
} from "@/lib/payment-receipt";
import { formatTehranDate } from "@/lib/tehran-time";
import { cn } from "@/lib/utils";
import { listWallets, listWalletTransactions, type LedgerRow } from "@/lib/wallet-api";
import { paymentReturnMessage } from "@/lib/wallet-messages";

export type PaymentReceiptView = {
  kind: "receipt";
  result: PaymentResult | null;
  charge: PendingCharge | null;
  payerName: string;
  payerPhone: string;
  credit: LedgerRow | null;
};

type ReceiptScreen =
  | PaymentReceiptView
  | { kind: "blocked"; message: string }
  | { kind: "unavailable"; message: string };

type PaymentReceiptProps = {
  initialReceipt?: PaymentReceiptView;
};

/** Receipt after Zarinpal. Success is shown only when the ledger confirms the credit. */
export function PaymentReceipt({ initialReceipt }: PaymentReceiptProps) {
  const router = useRouter();
  const [screen, setScreen] = useState<ReceiptScreen | null>(initialReceipt ?? null);
  const [loading, setLoading] = useState(!initialReceipt);

  useEffect(() => {
    if (initialReceipt) {
      return;
    }
    let cancelled = false;
    void loadPaymentReceipt().then((next) => {
      if (cancelled) {
        return;
      }
      if (next.kind === "signed-out") {
        router.replace("/login");
        return;
      }
      setScreen(next);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [initialReceipt, router]);

  if (loading || !screen) {
    return <p className="text-sm text-muted-foreground">در حال خواندن نتیجه پرداخت...</p>;
  }

  if (screen.kind === "blocked" || screen.kind === "unavailable") {
    return (
      <p className="text-sm text-destructive" role="alert">
        {screen.message}
      </p>
    );
  }

  return <ReceiptCard receipt={screen} />;
}

function ReceiptCard({ receipt }: { receipt: PaymentReceiptView }) {
  const confirmed = Boolean(receipt.credit);
  const failed = receipt.result?.payment === "failed";
  const message = receiptMessage(receipt.result, confirmed);

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-3">
          <CardTitle>جزئیات شارژ</CardTitle>
          {receipt.result ? (
            <Badge variant={confirmed ? "positive" : failed ? "destructive" : "outline"}>
              {confirmed ? "موفق" : failed ? "ناموفق" : "در انتظار تأیید"}
            </Badge>
          ) : null}
        </div>
        <CardDescription>{message}</CardDescription>
      </CardHeader>
      <CardContent>
        <dl className="flex flex-col gap-3">
          <ReceiptRow
            label={confirmed ? "مبلغ ثبت‌شده" : "مبلغ درخواستی"}
            value={amountLabel(receipt)}
            ltr
          />
          <ReceiptRow label="توضیح" value={receipt.charge?.description ?? ""} />
          <ReceiptRow label="کیف پول" value={receipt.charge?.walletName ?? ""} />
          <ReceiptRow
            label="شماره درخواست"
            value={receipt.charge ? receipt.charge.attemptId.toLocaleString("fa-IR") : ""}
            ltr
          />
          <ReceiptRow label="پرداخت‌کننده" value={receipt.payerName} />
          <ReceiptRow label="شماره موبایل" value={payerPhoneLabel(receipt.payerPhone)} ltr />
          <ReceiptRow label="زمان ثبت" value={receipt.credit ? formatTehranDate(receipt.credit.createdAt) : ""} />
        </dl>
      </CardContent>
      <CardFooter>
        <Link
          href="/account"
          className={cn(buttonVariants(), "h-11 w-full text-base")}
          onClick={() => clearPaymentReceipt()}
        >
          بازگشت به حساب
        </Link>
      </CardFooter>
    </Card>
  );
}

function ReceiptRow({ label, value, ltr = false }: { label: string; value: string; ltr?: boolean }) {
  if (!value) {
    return null;
  }
  return (
    <div className="flex items-start justify-between gap-3">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-end font-medium" dir={ltr ? "ltr" : undefined}>
        {value}
      </dd>
    </div>
  );
}

function receiptMessage(result: PaymentResult | null, confirmed: boolean): string {
  if (!result) {
    return "نتیجه پرداختی برای نمایش نیست. اگر مبلغ کم شده، موجودی حساب را بررسی کنید.";
  }
  if (result.payment === "success" && !confirmed) {
    return "پرداخت هنوز در حساب ثبت نشده است. موجودی را از صفحه کیف پول بررسی کنید.";
  }
  return paymentReturnMessage(result.payment, result.code);
}

function amountLabel(receipt: PaymentReceiptView): string {
  const rial = receipt.credit?.amount ?? receipt.charge?.amountRial;
  return rial ? `${formatTomanFromRialString(rial)} تومان` : "";
}

function payerPhoneLabel(phone: string): string {
  if (!phone) {
    return "";
  }
  return phone.includes("*") ? phone : formatIranMobileInput(phone);
}

async function loadPaymentReceipt(): Promise<ReceiptScreen | { kind: "signed-out" }> {
  const result = capturePaymentResult();
  const session = await readSession();
  if (session.status === "signed-out") {
    return { kind: "signed-out" };
  }
  if (session.status === "blocked") {
    return {
      kind: "blocked",
      message: session.code === "ACCOUNT_DISABLED" ? "این حساب غیرفعال است." : "این حساب تعلیق شده است.",
    };
  }
  if (session.status === "unavailable") {
    return { kind: "unavailable", message: "سرویس موقتاً در دسترس نیست. چند دقیقه دیگر تلاش کنید." };
  }
  const charge = await trustedCharge(readPendingCharge());
  const credit = await readMatchingCredit(result, charge);
  return {
    kind: "receipt",
    result,
    charge,
    payerName: session.user.fullName ?? "",
    payerPhone: session.user.phone,
    credit,
  };
}

async function trustedCharge(charge: PendingCharge | null): Promise<PendingCharge | null> {
  if (!charge) {
    return null;
  }
  try {
    const wallets = await listWallets();
    const wallet = wallets.find((item) => item.id === charge.walletId);
    if (!wallet) {
      return null;
    }
    return { ...charge, walletName: wallet.displayName?.trim() || charge.walletName };
  } catch {
    return null;
  }
}

async function readMatchingCredit(
  result: PaymentResult | null,
  charge: PendingCharge | null,
): Promise<LedgerRow | null> {
  if (!result || result.payment !== "success" || result.code !== "OK" || !charge) {
    return null;
  }
  try {
    const rows = await listWalletTransactions(charge.walletId);
    const credit = rows.find((row) => row.type === "GatewayCredit" && row.gatewayAttemptId === charge.attemptId);
    const paid = credit ? parseRialString(credit.amount) : null;
    const requested = parseRialString(charge.amountRial);
    if (!credit || paid === null || requested === null || paid !== requested) {
      return null;
    }
    return credit;
  } catch {
    return null;
  }
}
