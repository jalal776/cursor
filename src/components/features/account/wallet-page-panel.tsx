"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { WalletPanel } from "@/components/features/account/wallet-panel";
import { ensureCsrf, readSession } from "@/lib/auth-api";
import type { WalletSnapshot } from "@/lib/wallet-api";

type WalletPagePanelProps = {
  initialWallet?: WalletSnapshot;
};

/** Signed-in wallet page: restore the session, then show charge, ledger, and refunds. */
export function WalletPagePanel({ initialWallet }: WalletPagePanelProps) {
  const router = useRouter();
  const [ready, setReady] = useState(Boolean(initialWallet));
  const [error, setError] = useState("");

  useEffect(() => {
    if (initialWallet) {
      return;
    }
    let cancelled = false;
    void restoreWalletSession({
      onSignedIn: () => {
        if (!cancelled) {
          setReady(true);
          setError("");
        }
      },
      onSignedOut: () => {
        if (!cancelled) {
          router.replace("/login");
        }
      },
      onBlocked: (message) => {
        if (!cancelled) {
          setError(message);
          setReady(true);
        }
      },
      onUnavailable: (message) => {
        if (!cancelled) {
          setError(message);
          setReady(true);
        }
      },
    });
    return () => {
      cancelled = true;
    };
  }, [initialWallet, router]);

  if (!ready) {
    return <p className="text-sm text-muted-foreground">در حال باز کردن کیف پول...</p>;
  }

  if (error) {
    return (
      <p className="text-sm text-destructive" role="alert">
        {error}
      </p>
    );
  }

  return <WalletPanel initialWallet={initialWallet} />;
}

async function restoreWalletSession({
  onSignedIn,
  onSignedOut,
  onBlocked,
  onUnavailable,
}: {
  onSignedIn: () => void;
  onSignedOut: () => void;
  onBlocked: (message: string) => void;
  onUnavailable: (message: string) => void;
}) {
  try {
    await ensureCsrf();
  } catch {
    onUnavailable("سرویس موقتاً در دسترس نیست. چند دقیقه دیگر تلاش کنید.");
    return;
  }
  const session = await readSession();
  if (session.status === "signed-in") {
    onSignedIn();
    return;
  }
  if (session.status === "blocked") {
    onBlocked(session.code === "ACCOUNT_SUSPENDED" ? "این حساب تعلیق شده است." : "این حساب غیرفعال است.");
    return;
  }
  if (session.status === "unavailable") {
    onUnavailable("سرویس موقتاً در دسترس نیست. چند دقیقه دیگر تلاش کنید.");
    return;
  }
  onSignedOut();
}
