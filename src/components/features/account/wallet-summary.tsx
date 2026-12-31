"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { AuthApiError } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { listWallets, type WalletSnapshot } from "@/lib/wallet-api";
import { walletErrorMessage } from "@/lib/wallet-messages";

type WalletSummaryProps = {
  initialWallet?: WalletSnapshot;
};

/** Account overview: wallet count only. Balances stay on the wallet page. */
export function WalletSummary({ initialWallet }: WalletSummaryProps) {
  const router = useRouter();
  const [walletCount, setWalletCount] = useState(() => initialWallet?.wallets.length ?? 0);
  const [loading, setLoading] = useState(!initialWallet);
  const [error, setError] = useState("");

  useEffect(() => {
    if (initialWallet) {
      return;
    }
    let cancelled = false;
    void (async () => {
      setLoading(true);
      setError("");
      try {
        const wallets = await listWallets();
        if (!cancelled) {
          setWalletCount(wallets.length);
        }
      } catch (caught) {
        if (!cancelled) {
          handleSummaryFailure(caught, router, setError);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [initialWallet, router]);

  if (loading) {
    return <p className="text-sm text-muted-foreground">در حال خواندن کیف پول...</p>;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>کیف پول</CardTitle>
        <CardDescription>{summaryDescription(walletCount)}</CardDescription>
      </CardHeader>
      {error ? (
        <CardContent>
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        </CardContent>
      ) : null}
      <CardFooter>
        <Link href="/account/wallet" className={cn(buttonVariants(), "h-11 w-full text-base")}>
          {walletCount === 0 ? "ساخت کیف پول" : "مدیریت کیف پول"}
        </Link>
      </CardFooter>
    </Card>
  );
}

function summaryDescription(walletCount: number): string {
  if (walletCount <= 0) {
    return "برای شارژ، اول یک کیف پول بسازید.";
  }
  return `${walletCount.toLocaleString("fa-IR")} کیف پول`;
}

function handleSummaryFailure(error: unknown, router: ReturnType<typeof useRouter>, setError: (message: string) => void) {
  if (error instanceof AuthApiError && (error.code === "UNAUTHENTICATED" || error.status === 401)) {
    router.replace("/login");
    return;
  }
  setError(walletErrorMessage(error));
}
