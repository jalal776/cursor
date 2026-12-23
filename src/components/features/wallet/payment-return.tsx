"use client";

import Link from "next/link";
import { useEffect, useSyncExternalStore } from "react";

import { paymentReturnMessage } from "@/lib/wallet-messages";

const NOTICE_KEY = "wallet-payment-notice";
const NOTICE_EVENT = "wallet-payment";
let noticeReady = false;

/** Show the Zarinpal return result, then drop the query so refresh does not repeat it. */
export function PaymentReturn() {
  const notice = useSyncExternalStore(subscribePaymentNotice, readPaymentNotice, () => "");
  const failed = Boolean(notice) && notice !== paymentReturnMessage("success", "OK");

  useEffect(() => {
    capturePaymentReturn();
  }, []);

  if (!notice) {
    return null;
  }

  return (
    <div
      className={failed ? "rounded-lg border border-destructive/30 bg-destructive/5 p-4" : "rounded-lg border p-4"}
      role={failed ? "alert" : "status"}
    >
      <p className="text-sm">{notice}</p>
      <Link href="/account" className="mt-2 inline-block text-sm text-muted-foreground">
        مشاهده کیف پول
      </Link>
    </div>
  );
}

/** Read the payment notice saved for the account page. */
export function takePaymentNotice(): string {
  if (typeof window === "undefined") {
    return "";
  }
  return window.sessionStorage.getItem(NOTICE_KEY) ?? "";
}

function subscribePaymentNotice(onStoreChange: () => void): () => void {
  window.addEventListener(NOTICE_EVENT, onStoreChange);
  return () => window.removeEventListener(NOTICE_EVENT, onStoreChange);
}

function readPaymentNotice(): string {
  if (!noticeReady) {
    return "";
  }
  return window.sessionStorage.getItem(NOTICE_KEY) ?? "";
}

function capturePaymentReturn(): void {
  noticeReady = true;
  const params = new URLSearchParams(window.location.search);
  const payment = params.get("payment");
  if (!payment) {
    window.dispatchEvent(new Event(NOTICE_EVENT));
    return;
  }
  const message = paymentReturnMessage(payment, params.get("code") ?? "");
  window.sessionStorage.setItem(NOTICE_KEY, message);
  params.delete("payment");
  params.delete("code");
  const next = params.toString();
  window.history.replaceState(null, "", next ? `${window.location.pathname}?${next}` : window.location.pathname);
  window.dispatchEvent(new Event(NOTICE_EVENT));
}
