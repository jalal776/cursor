"use client";

import { useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { AuthApiError } from "@/lib/api-client";
import { authErrorMessage } from "@/lib/auth-messages";
import { readReferral, type ReferralInfo } from "@/lib/referral-api";
import { invitePath } from "@/lib/referral-code";

type InviteFriendsProps = {
  initialReferral?: ReferralInfo;
};

/** Invite card: load the signed-in user's code from the API, then share it. */
export function InviteFriends({ initialReferral }: InviteFriendsProps) {
  const router = useRouter();
  const origin = useSyncExternalStore(emptySubscribe, readOrigin, () => "");
  const [referral, setReferral] = useState<ReferralInfo | null>(initialReferral ?? null);
  const [loading, setLoading] = useState(!initialReferral);
  const [loadError, setLoadError] = useState("");
  const [reload, setReload] = useState(0);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const visit = useRef(0);
  const code = referral?.referralCode ?? "";
  const link = origin && code ? `${origin}${invitePath(code)}` : "";

  /** Drop leftover copy feedback when Activity shows this page again. */
  useLayoutEffect(() => {
    const current = visit.current + 1;
    visit.current = current;
    const timer = window.setTimeout(() => {
      setNotice("");
      setError("");
      setBusy(false);
    }, 0);
    return () => {
      visit.current += 1;
      window.clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    if (initialReferral) {
      return;
    }
    let cancelled = false;
    void (async () => {
      setLoading(true);
      setLoadError("");
      try {
        const next = await readReferral();
        if (cancelled) {
          return;
        }
        if (!next.referralCode) {
          setLoadError("کد دعوت خوانده نشد. دوباره تلاش کنید.");
          return;
        }
        setReferral(next);
      } catch (caught) {
        if (!cancelled) {
          handleReferralFailure(caught, router, setLoadError);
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
  }, [initialReferral, reload, router]);

  async function copyValue(value: string, fieldId: string, success: string) {
    if (busy || !value) {
      return;
    }
    const current = visit.current;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const copied = await copyText(value, fieldId);
      if (visit.current !== current) {
        return;
      }
      if (!copied) {
        setError("کپی انجام نشد. متن را دستی انتخاب کنید.");
        return;
      }
      setNotice(success);
    } finally {
      if (visit.current === current) {
        setBusy(false);
      }
    }
  }

  async function shareLink() {
    if (busy || !link) {
      return;
    }
    if (typeof navigator.share !== "function") {
      await copyValue(link, "invite-link", "لینک دعوت کپی شد.");
      return;
    }
    const current = visit.current;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await navigator.share({
        title: "دعوت از دوستان",
        text: `با این کد دعوت وارد شوید: ${code}`,
        url: link,
      });
      if (visit.current !== current) {
        return;
      }
      setNotice("لینک دعوت آماده اشتراک است.");
    } catch (caught) {
      if (visit.current !== current || (caught instanceof DOMException && caught.name === "AbortError")) {
        return;
      }
      setError("اشتراک لینک انجام نشد. لینک را کپی کنید.");
    } finally {
      if (visit.current === current) {
        setBusy(false);
      }
    }
  }

  if (loading) {
    return <p className="text-sm text-muted-foreground">در حال خواندن کد دعوت...</p>;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>دعوت از دوستان</CardTitle>
        <CardDescription>کد یا لینک دعوت را برای دوستانتان بفرستید.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-5">
        {loadError ? (
          <>
            <p className="text-sm text-destructive" role="alert">
              {loadError}
            </p>
            <Button type="button" variant="outline" className="h-11 w-full text-base" disabled={loading} onClick={() => setReload((current) => current + 1)}>
              تلاش دوباره
            </Button>
          </>
        ) : null}
        {referral ? (
          <>
            <p className="text-sm">
              دوستان دعوت‌شده: {referral.inviteCount.toLocaleString("fa-IR")}
            </p>
            {referral.referredById !== null ? (
              <p className="text-sm text-muted-foreground">شما با دعوت یک دوست وارد شده‌اید.</p>
            ) : null}
            <CopyField
              id="invite-code"
              label="کد دعوت"
              value={code}
              copyLabel="کپی کد"
              disabled={busy || !code}
              onCopy={() => void copyValue(code, "invite-code", "کد دعوت کپی شد.")}
            />
            <CopyField
              id="invite-link"
              label="لینک دعوت"
              value={link}
              copyLabel="کپی لینک"
              disabled={busy || !link}
              onCopy={() => void copyValue(link, "invite-link", "لینک دعوت کپی شد.")}
            />
            <Button type="button" size="lg" className="h-11 w-full text-base" disabled={busy || !link} onClick={() => void shareLink()}>
              اشتراک لینک
            </Button>
          </>
        ) : null}
        {notice ? (
          <p className="text-sm text-muted-foreground" role="status">
            {notice}
          </p>
        ) : null}
        {error ? (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}

function CopyField({
  id,
  label,
  value,
  copyLabel,
  disabled,
  onCopy,
}: {
  id: string;
  label: string;
  value: string;
  copyLabel: string;
  disabled: boolean;
  onCopy: () => void;
}) {
  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input id={id} name={id} readOnly dir="ltr" value={value} className="h-12 text-base md:text-base" />
        <Button type="button" variant="outline" className="h-11 w-full text-base sm:w-auto" disabled={disabled} onClick={onCopy}>
          {copyLabel}
        </Button>
      </div>
    </Field>
  );
}

function handleReferralFailure(error: unknown, router: ReturnType<typeof useRouter>, setError: (message: string) => void) {
  if (error instanceof AuthApiError && (error.code === "UNAUTHENTICATED" || error.status === 401)) {
    router.replace("/login");
    return;
  }
  if (error instanceof AuthApiError && (error.code === "ACCOUNT_SUSPENDED" || error.code === "ACCOUNT_DISABLED")) {
    setError(authErrorMessage(error));
    return;
  }
  setError(authErrorMessage(error, "کد دعوت خوانده نشد. دوباره تلاش کنید."));
}

async function copyText(value: string, fieldId: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    return copyFromField(fieldId);
  }
}

function copyFromField(fieldId: string): boolean {
  const field = document.getElementById(fieldId);
  if (!(field instanceof HTMLInputElement)) {
    return false;
  }
  field.focus();
  field.select();
  return document.execCommand("copy");
}

function emptySubscribe(): () => void {
  return () => undefined;
}

function readOrigin(): string {
  return window.location.origin;
}
