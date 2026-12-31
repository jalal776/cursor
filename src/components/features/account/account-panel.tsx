"use client";

import { LoaderCircleIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore, type FormEvent } from "react";

import { InviteFriends } from "@/components/features/account/invite-friends";
import { WalletSummary } from "@/components/features/account/wallet-summary";
import { ImageUploader } from "@/components/organisms/image-uploader/image-uploader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  readAccount,
  resumeFromPublicUser,
  saveProfile,
  signOut,
  subscribeAccount,
  type Account,
} from "@/lib/account-store";
import { ensureCsrf, logout, readSession } from "@/lib/auth-api";
import { clearPaymentReceipt } from "@/lib/payment-receipt";
import { authErrorMessage } from "@/lib/auth-messages";
import { ensureImageSession } from "@/lib/image-upload-client";
import type { ReferralInfo } from "@/lib/referral-api";
import type { WalletSnapshot } from "@/lib/wallet-api";

const SAMPLE_REFERRAL: ReferralInfo = {
  referralCode: "A1B2C",
  referredById: null,
  inviteCount: 0,
};

function emptySubscribe(): () => void {
  return () => undefined;
}

type AccountPanelProps = {
  initialAccount?: Account;
  initialWallet?: WalletSnapshot;
  initialReferral?: ReferralInfo;
};

/** Signed-in account: profile, wallet summary, and invite UI. */
export function AccountPanel({ initialAccount, initialWallet, initialReferral }: AccountPanelProps) {
  const router = useRouter();
  const isClient = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const stored = useSyncExternalStore(subscribeAccount, readAccount, () => null);
  const [override, setOverride] = useState<Account | null>(initialAccount ?? null);
  const account = initialAccount ? override : isClient ? stored : null;
  const [busy, setBusy] = useState(false);
  const [sessionError, setSessionError] = useState("");
  const [authReady, setAuthReady] = useState(Boolean(initialAccount));
  const phone = account?.phone;

  useEffect(() => {
    if (initialAccount || !isClient) {
      return;
    }
    let cancelled = false;
    void restoreAccountSession({
      onSignedIn: (user) => {
        if (cancelled) {
          return;
        }
        if (!readAccount()) {
          resumeFromPublicUser(user);
        }
        clearPaymentReceipt();
        setBusy(false);
        setAuthReady(true);
        setSessionError("");
      },
      onSignedOut: () => {
        if (!cancelled) {
          signOut();
          setBusy(false);
          setAuthReady(false);
          router.replace("/login");
        }
      },
      onBlocked: (message) => {
        if (!cancelled) {
          signOut();
          setSessionError(message);
          setAuthReady(true);
        }
      },
      onUnavailable: (message) => {
        if (!cancelled) {
          setSessionError(message);
          setAuthReady(true);
        }
      },
    });
    return () => {
      cancelled = true;
    };
  }, [initialAccount, isClient, router]);

  useEffect(() => {
    if (!busy) {
      return;
    }
    const onLeave = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", onLeave);
    return () => window.removeEventListener("beforeunload", onLeave);
  }, [busy]);

  useEffect(() => {
    if (initialAccount || !phone) {
      return;
    }
    let cancelled = false;
    if (!/^09\d{9}$/.test(phone)) {
      return;
    }
    void ensureImageSession(phone).then(
      () => {
        if (!cancelled) {
          setSessionError("");
        }
      },
      () => {
        if (!cancelled) {
          setSessionError("نشست تصویر برقرار نشد. صفحه را تازه کنید.");
        }
      },
    );
    return () => {
      cancelled = true;
    };
  }, [initialAccount, phone]);

  if (!authReady) {
    return <p className="text-sm text-muted-foreground">در حال باز کردن حساب...</p>;
  }

  if (!account) {
    return (
      <p className="text-sm text-destructive" role="alert">
        {sessionError || "حساب باز نشد. دوباره وارد شوید."}
      </p>
    );
  }

  async function onLogout() {
    if (busy) {
      return;
    }
    setBusy(true);
    try {
      await logout();
      await ensureCsrf().catch(() => undefined);
      clearPaymentReceipt();
      signOut();
      setBusy(false);
      setAuthReady(false);
      router.replace("/login");
    } catch (error) {
      setSessionError(authErrorMessage(error, "خروج انجام نشد. دوباره تلاش کنید."));
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      {initialAccount ? null : (
        <div className="flex flex-wrap items-center justify-end gap-3">
          <Button type="button" variant="outline" className="h-11 text-base" disabled={busy} onClick={() => void onLogout()}>
            خروج از حساب کاربری
          </Button>
        </div>
      )}
      {sessionError ? (
        <p className="text-sm text-destructive" role="alert">
          {sessionError}
        </p>
      ) : null}
      <ProfileCard account={account} busy={busy} onBusy={setBusy} onSaved={setOverride} />
      <WalletSummary initialWallet={initialWallet} />
      <InviteFriends initialReferral={initialAccount ? (initialReferral ?? SAMPLE_REFERRAL) : undefined} />
    </div>
  );
}

async function restoreAccountSession({
  onSignedIn,
  onSignedOut,
  onBlocked,
  onUnavailable,
}: {
  onSignedIn: (user: { phone: string; fullName: string | null }) => void;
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
    onSignedIn(session.user);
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

function ProfileCard({
  account,
  busy,
  onBusy,
  onSaved,
}: {
  account: Account;
  busy: boolean;
  onBusy: (busy: boolean) => void;
  onSaved: (account: Account) => void;
}) {
  const [name, setName] = useState(account.name);
  const [avatarDataUrl, setAvatarDataUrl] = useState(account.avatarDataUrl);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [pending, setPending] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) {
      return;
    }
    const trimmed = name.trim();
    if (!trimmed) {
      setError("نام را وارد کنید.");
      setSaved(false);
      return;
    }

    setError("");
    setSaved(false);
    setPending(true);
    onBusy(true);
    try {
      const next = saveProfile(account, { name: trimmed, avatarDataUrl });
      onSaved(next);
      setSaved(true);
    } catch {
      setError("ذخیره انجام نشد. تصویر کوچک‌تری انتخاب کنید.");
    } finally {
      setPending(false);
      onBusy(false);
    }
  }

  function onUploaded(url: string) {
    setAvatarDataUrl(url);
    setSaved(false);
    onSaved(saveProfile(account, { name: account.name, avatarDataUrl: url }));
  }

  function onCleared() {
    setAvatarDataUrl(null);
    setSaved(false);
    onSaved(saveProfile(account, { name: account.name, avatarDataUrl: null }));
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>نام و تصویر</CardTitle>
        <CardDescription>نام و تصویر حساب را بسازید یا بعداً عوض کنید.</CardDescription>
      </CardHeader>
      <CardContent>
        <form className="flex flex-col gap-5" onSubmit={onSubmit} noValidate>
          <ImageUploader
            imageUrl={avatarDataUrl}
            name={name}
            disabled={busy}
            onBusy={onBusy}
            onUploaded={onUploaded}
            onCleared={onCleared}
          />
          <Field data-invalid={error ? true : undefined}>
            <FieldLabel htmlFor="name">نام</FieldLabel>
            <Input
              id="name"
              name="name"
              autoComplete="name"
              enterKeyHint="done"
              maxLength={40}
              value={name}
              aria-invalid={Boolean(error)}
              className="h-12 text-base md:text-base"
              onChange={(event) => {
                setName(event.target.value);
                setError("");
                setSaved(false);
              }}
            />
            <FieldError>{error}</FieldError>
          </Field>
          <Button type="submit" size="lg" className="h-11 w-full text-base" disabled={busy}>
            {pending ? <LoaderCircleIcon className="animate-spin" aria-hidden /> : null}
            {pending ? "در حال ذخیره" : "ذخیره"}
          </Button>
          {saved ? (
            <p className="text-sm text-muted-foreground" role="status">
              نام و تصویر ذخیره شد.
            </p>
          ) : null}
        </form>
      </CardContent>
    </Card>
  );
}
