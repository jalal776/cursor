"use client";

import { LoaderCircleIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore, type FormEvent } from "react";

import { ImageUploader } from "@/components/organisms/image-uploader/image-uploader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  applyMoneyRequest,
  ensureSampleTransactions,
  readAccount,
  resumeFromPublicUser,
  saveProfile,
  signOut,
  subscribeAccount,
  type Account,
  type TransactionType,
} from "@/lib/account-store";
import { ensureCsrf, logout, readSession } from "@/lib/auth-api";
import { authErrorMessage } from "@/lib/auth-messages";
import { bankLogoUrl, resolveBankByCard } from "@/lib/bank-card-logo";
import { ensureImageSession } from "@/lib/image-upload-client";
import { formatIranMobileInput, toEnglishDigits, toPersianDigits } from "@/lib/iran-mobile";
import { formatTomanFromRial, formatTomanInput, parseTomanInput, TOMAN_AMOUNT_PLACEHOLDER, tomanInputCaret, tomanToRial } from "@/lib/money";
import { formatTehranDate } from "@/lib/tehran-time";
import { cn } from "@/lib/utils";

function emptySubscribe(): () => void {
  return () => undefined;
}

type AccountPanelProps = {
  initialAccount?: Account;
};

/** Signed-in account: profile, balance, money requests, and recent activity. */
export function AccountPanel({ initialAccount }: AccountPanelProps) {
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
    if (initialAccount || !stored) {
      return;
    }
    ensureSampleTransactions(stored);
  }, [initialAccount, stored]);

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
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          شماره{" "}
          <span dir="ltr">
            {account.phone.includes("*") ? account.phone : formatIranMobileInput(account.phone)}
          </span>
        </p>
        {initialAccount ? null : (
          <Button type="button" variant="outline" className="h-11 text-base" disabled={busy} onClick={() => void onLogout()}>
            خروج
          </Button>
        )}
      </div>
      {sessionError ? (
        <p className="text-sm text-destructive" role="alert">
          {sessionError}
        </p>
      ) : null}
      <ProfileCard account={account} busy={busy} onBusy={setBusy} onSaved={setOverride} />
      <WalletCard account={account} busy={busy} onBusy={setBusy} onChanged={setOverride} />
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

function WalletCard({
  account,
  busy,
  onBusy,
  onChanged,
}: {
  account: Account;
  busy: boolean;
  onBusy: (busy: boolean) => void;
  onChanged: (account: Account) => void;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>کیف پول</CardTitle>
        <CardDescription>
          موجودی: <span dir="ltr">{formatTomanFromRial(account.balanceRial)}</span> تومان
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <div className="grid grid-cols-1 gap-3">
          <MoneyRequest
            account={account}
            type="deposit"
            title="واریز وجه"
            trigger="افزایش موجودی"
            action="درخواست واریز"
            busy={busy}
            onBusy={onBusy}
            onChanged={onChanged}
          />
          <MoneyRequest
            account={account}
            type="withdraw"
            title="برداشت وجه"
            trigger="برداشت وجه"
            action="درخواست برداشت"
            busy={busy}
            onBusy={onBusy}
            onChanged={onChanged}
          />
        </div>
        <TransactionList transactions={account.transactions} />
      </CardContent>
    </Card>
  );
}

const CARD_LENGTH = 16;
const CARD_PLACEHOLDER = "۶۰۳۷ ۹۹۱۲ ۳۴۵۶ ۷۸۹۰";

/** Keep 16 digits, grouped by four, shown in Persian. */
function formatCardNumber(value: string): string {
  const digits = toEnglishDigits(value).replace(/\D/g, "").slice(0, CARD_LENGTH);
  return toPersianDigits(digits.replace(/(\d{4})(?=\d)/g, "$1 "));
}

function MoneyRequest({
  account,
  type,
  title,
  trigger,
  action,
  busy,
  onBusy,
  onChanged,
}: {
  account: Account;
  type: TransactionType;
  title: string;
  trigger: string;
  action: string;
  busy: boolean;
  onBusy: (busy: boolean) => void;
  onChanged: (account: Account) => void;
}) {
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState("");
  const [cardNumber, setCardNumber] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  const [pending, setPending] = useState(false);
  const fieldId = `${type}-amount`;
  const asksForCard = type === "withdraw";
  const bank = asksForCard ? resolveBankByCard(cardNumber) : null;
  const logoUrl = bank ? bankLogoUrl(bank) : null;

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) {
      return;
    }
    const toman = parseTomanInput(amount);
    if (toman === null) {
      setError("مبلغ را به تومان وارد کنید.");
      setDone("");
      return;
    }
    const cardDigits = toEnglishDigits(cardNumber).replace(/\D/g, "");
    if (asksForCard && cardDigits.length !== CARD_LENGTH) {
      setError("شماره کارت ۱۶ رقمی را وارد کنید.");
      setDone("");
      return;
    }

    setError("");
    setDone("");
    setPending(true);
    onBusy(true);
    try {
      const next = applyMoneyRequest(account, type, tomanToRial(toman));
      onChanged(next);
      setAmount("");
      setCardNumber("");
      setOpen(false);
      setDone(type === "deposit" ? "درخواست واریز وجه ثبت شد." : "درخواست برداشت وجه ثبت شد.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "درخواست انجام نشد. دوباره تلاش کنید.");
    } finally {
      setPending(false);
      onBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger
          render={
            <Button
              variant={type === "deposit" ? "default" : "outline"}
              size="lg"
              className="h-11 w-full text-base"
              disabled={busy}
            />
          }
        >
          {trigger}
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>مبلغ را به تومان وارد کنید.</DialogDescription>
          </DialogHeader>
          <form className="flex flex-col gap-4" onSubmit={onSubmit} noValidate>
            <Field data-invalid={Boolean(error) && !error.startsWith("شماره کارت") ? true : undefined}>
              <FieldLabel htmlFor={fieldId}>مبلغ</FieldLabel>
              <Input
                id={fieldId}
                name={fieldId}
                inputMode="numeric"
                enterKeyHint={asksForCard ? "next" : "done"}
                dir="ltr"
                autoComplete="off"
                placeholder={TOMAN_AMOUNT_PLACEHOLDER}
                value={amount}
                aria-invalid={Boolean(error) && !error.startsWith("شماره کارت")}
                className="h-12 text-base md:text-base"
                onChange={(event) => {
                  const formatted = formatTomanInput(event.target.value);
                  setAmount(formatted);
                  setError("");
                  const field = event.target;
                  requestAnimationFrame(() => {
                    const caret = tomanInputCaret(formatted);
                    field.setSelectionRange(caret, caret);
                  });
                }}
              />
            </Field>
            {asksForCard ? (
              <Field data-invalid={error.startsWith("شماره کارت") ? true : undefined}>
                <FieldLabel htmlFor="card-number">شماره کارت</FieldLabel>
                <div className="relative" dir="ltr">
                  <Input
                    id="card-number"
                    name="cc-number"
                    inputMode="numeric"
                    enterKeyHint="done"
                    dir="ltr"
                    autoComplete="cc-number"
                    placeholder={CARD_PLACEHOLDER}
                    value={cardNumber}
                    maxLength={19}
                    aria-invalid={error.startsWith("شماره کارت")}
                    className={cn(
                      "h-12 text-base tracking-wide [unicode-bidi:bidi-override] md:text-base",
                      logoUrl && "ps-12",
                    )}
                    onChange={(event) => {
                      setCardNumber(formatCardNumber(event.target.value));
                      setError("");
                    }}
                  />
                  {bank && logoUrl ? (
                    <img
                      src={logoUrl}
                      alt={bank.nameFa}
                      width={28}
                      height={28}
                      className="pointer-events-none absolute start-2.5 top-1/2 size-7 -translate-y-1/2 object-contain"
                    />
                  ) : null}
                </div>
              </Field>
            ) : null}
            <FieldError>{error}</FieldError>
            <Button type="submit" size="lg" className="h-11 w-full text-base" disabled={busy}>
              {pending ? <LoaderCircleIcon className="animate-spin" aria-hidden /> : null}
              {pending ? "در حال ثبت" : action}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
      {done ? (
        <p className="text-sm text-muted-foreground" role="status">
          {done}
        </p>
      ) : null}
    </div>
  );
}

function TransactionList({ transactions }: { transactions: Account["transactions"] }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-sm font-medium">تراکنش‌های اخیر</h2>
      {transactions.length === 0 ? (
        <p className="text-sm text-muted-foreground">تراکنشی ثبت نشده است.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {transactions.map((transaction) => (
            <li key={transaction.id} className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 flex-col gap-1">
                <Badge variant={transaction.type === "deposit" ? "secondary" : "outline"}>
                  {transaction.type === "deposit" ? "واریز وجه" : "برداشت وجه"}
                </Badge>
                <time className="text-xs text-muted-foreground" dateTime={transaction.createdAt}>
                  {formatTehranDate(transaction.createdAt)}
                </time>
              </div>
              <span
                dir="ltr"
                className={cn(
                  "shrink-0 text-sm",
                  transaction.type === "withdraw" ? "text-destructive" : "text-positive",
                )}
              >
                <bdi>تومان</bdi> <bdi>{`${transaction.type === "withdraw" ? "−" : "+"}${formatTomanFromRial(transaction.amountRial)}`}</bdi>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
