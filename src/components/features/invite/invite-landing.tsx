"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { use, useEffect, useState } from "react";

import { buttonVariants } from "@/components/ui/button";
import { ensureCsrf, readSession } from "@/lib/auth-api";
import { captureReferralCode, cleanupReferralCode } from "@/lib/referral-code";
import { cn } from "@/lib/utils";

/** Save the invite from the URL, then send a visitor to login. */
export function InviteLanding({ params }: { params: Promise<{ code: string }> }) {
  const { code } = use(params);
  const router = useRouter();
  const cleaned = cleanupReferralCode(code);
  const [message, setMessage] = useState("کد دعوت ذخیره شد. برای ادامه وارد شوید.");

  useEffect(() => {
    captureReferralCode(cleaned);
    let cancelled = false;
    void (async () => {
      try {
        await ensureCsrf();
        const session = await readSession();
        if (cancelled) {
          return;
        }
        if (session.status === "signed-in") {
          router.replace("/account");
          return;
        }
        router.replace("/login");
      } catch {
        if (!cancelled) {
          setMessage("ورود خودکار انجام نشد. از دکمه زیر وارد شوید.");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [cleaned, router]);

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">{message}</p>
      {cleaned ? (
        <p className="text-sm">
          کد دعوت: <span dir="ltr">{cleaned}</span>
        </p>
      ) : (
        <p className="text-sm text-destructive" role="alert">
          این لینک دعوت کامل نیست. کد را در صفحه ورود وارد کنید.
        </p>
      )}
      <Link href="/login" className={cn(buttonVariants({ size: "lg" }), "h-11 w-full text-base")}>
        ادامه برای ورود
      </Link>
    </div>
  );
}
