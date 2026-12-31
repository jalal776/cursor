"use client";

import { LoaderCircleIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useSyncExternalStore, type FormEvent } from "react";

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
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { AuthApiError } from "@/lib/api-client";
import { bankLogoUrl, resolveBankByCard } from "@/lib/bank-card-logo";
import { toEnglishDigits, toPersianDigits } from "@/lib/iran-mobile";
import {
  formatTomanFromRialString,
  formatTomanInput,
  isChargeToman,
  parseTomanInput,
  TOMAN_AMOUNT_PLACEHOLDER,
  tomanInputCaret,
  tomanToRialString,
} from "@/lib/money";
import { formatTehranDate } from "@/lib/tehran-time";
import { cn } from "@/lib/utils";
import {
  createWallet,
  initiateWalletCharge,
  listWalletRefunds,
  listWallets,
  listWalletTransactions,
  readWalletBalance,
  requestWalletRefund,
  reverseWalletCredit,
  type LedgerRow,
  type RefundRow,
  type Wallet,
  type WalletBalance,
  type WalletSnapshot,
} from "@/lib/wallet-api";
import { isZarinpalPaymentUrl, savePendingCharge } from "@/lib/payment-receipt";
import { walletErrorMessage } from "@/lib/wallet-messages";

const CARD_LENGTH = 16;
const CARD_PLACEHOLDER = "۶۰۳۷ ۹۹۱۲ ۳۴۵۶ ۷۸۹۰";
const REVERSE_WINDOW_MS = 30 * 60 * 1000;
const REFUND_STATUS_FA: Record<RefundRow["status"], string> = {
  pending: "در انتظار",
  processing: "در حال انجام",
  paid: "پرداخت‌شده",
  rejected: "ردشده",
  failed: "ناموفق",
};

type WalletPanelProps = {
  initialWallet?: WalletSnapshot;
};

/** Wallet list, balance, Zarinpal top-up, reverse, and refund requests. */
export function WalletPanel({ initialWallet }: WalletPanelProps) {
  const router = useRouter();
  const [wallets, setWallets] = useState<Wallet[]>(initialWallet?.wallets ?? []);
  const [selectedId, setSelectedId] = useState<number | null>(initialWallet?.selectedId ?? null);
  const [balance, setBalance] = useState<WalletBalance | null>(initialWallet?.balance ?? null);
  const [transactions, setTransactions] = useState<LedgerRow[]>(initialWallet?.transactions ?? []);
  const [refunds, setRefunds] = useState<RefundRow[]>(initialWallet?.refunds ?? []);
  const [loading, setLoading] = useState(!initialWallet);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const selected = wallets.find((wallet) => wallet.id === selectedId) ?? null;
  const isOwner = selected?.role === "owner";

  useEffect(() => {
    if (initialWallet) {
      return;
    }
    let cancelled = false;
    void (async () => {
      setLoading(true);
      setError("");
      try {
        const nextWallets = await listWallets();
        if (cancelled) {
          return;
        }
        setWallets(nextWallets);
        const nextId = pickWalletId(nextWallets, null);
        setSelectedId(nextId);
        if (nextId === null) {
          setBalance(null);
          setTransactions([]);
          setRefunds([]);
          return;
        }
        const owner = nextWallets.find((wallet) => wallet.id === nextId)?.role === "owner";
        const [nextBalance, nextTransactions, nextRefunds] = await Promise.all([
          readWalletBalance(nextId),
          listWalletTransactions(nextId),
          owner ? listWalletRefunds(nextId) : Promise.resolve([]),
        ]);
        if (cancelled) {
          return;
        }
        setBalance(nextBalance);
        setTransactions(nextTransactions);
        setRefunds(nextRefunds);
      } catch (caught) {
        if (!cancelled) {
          handleWalletFailure(caught, router, setError);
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

  async function reloadWallets(preferredId?: number) {
    setLoading(true);
    setError("");
    try {
      const nextWallets = await listWallets();
      setWallets(nextWallets);
      const nextId = pickWalletId(nextWallets, preferredId ?? selectedId);
      setSelectedId(nextId);
      if (nextId === null) {
        setBalance(null);
        setTransactions([]);
        setRefunds([]);
        return;
      }
      await reloadWallet(nextId, nextWallets.find((wallet) => wallet.id === nextId)?.role === "owner");
    } catch (caught) {
      handleWalletFailure(caught, router, setError);
    } finally {
      setLoading(false);
    }
  }

  async function reloadWallet(walletId: number, owner: boolean) {
    const [nextBalance, nextTransactions, nextRefunds] = await Promise.all([
      readWalletBalance(walletId),
      listWalletTransactions(walletId),
      owner ? listWalletRefunds(walletId) : Promise.resolve([]),
    ]);
    setBalance(nextBalance);
    setTransactions(nextTransactions);
    setRefunds(nextRefunds);
  }

  async function onSelectWallet(walletId: number) {
    if (pending || walletId === selectedId) {
      return;
    }
    setSelectedId(walletId);
    setPending(true);
    setError("");
    try {
      await reloadWallet(walletId, wallets.find((wallet) => wallet.id === walletId)?.role === "owner");
    } catch (caught) {
      handleWalletFailure(caught, router, setError);
    } finally {
      setPending(false);
    }
  }

  if (loading) {
    return <p className="text-sm text-muted-foreground">در حال خواندن کیف پول...</p>;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>کیف پول</CardTitle>
        <CardDescription>
          {balance ? (
            <>
              موجودی قابل برداشت: <span dir="ltr">{formatTomanFromRialString(balance.available)}</span> تومان
            </>
          ) : (
            "برای شارژ، اول یک کیف پول بسازید."
          )}
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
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
        {balance && balance.restricted !== "0" ? (
          <p className="text-sm text-muted-foreground">
            مبلغ رزروشده: <span dir="ltr">{formatTomanFromRialString(balance.restricted)}</span> تومان. این مبلغ قابل خرج نیست.
          </p>
        ) : null}
        {wallets.length === 0 ? (
          <CreateWalletForm
            pending={pending}
            onPending={setPending}
            onCreated={(wallet) => void reloadWallets(wallet.id)}
            onError={setError}
          />
        ) : (
          <>
            {wallets.length > 1 ? (
              <WalletPicker wallets={wallets} selectedId={selectedId} disabled={pending} onSelect={(id) => void onSelectWallet(id)} />
            ) : null}
            {selected && !isOwner ? (
              <p className="text-sm text-muted-foreground">شارژ، برگشت و بازپرداخت فقط برای مالک کیف پول است.</p>
            ) : null}
            {selected && isOwner ? (
              <ChargeForm
                walletId={selected.id}
                walletName={walletLabel(selected)}
                pending={pending}
                onPending={setPending}
                onError={setError}
              />
            ) : null}
            <LedgerList
              walletId={selectedId}
              owner={Boolean(isOwner)}
              transactions={transactions}
              refunds={refunds}
              pending={pending}
              onPending={setPending}
              onError={setError}
              onNotice={setNotice}
              onChanged={() => (selectedId ? reloadWallet(selectedId, Boolean(isOwner)) : Promise.resolve())}
            />
            {isOwner ? <RefundList refunds={refunds} /> : null}
            <CreateWalletForm
              pending={pending}
              onPending={setPending}
              onCreated={(wallet) => void reloadWallets(wallet.id)}
              onError={setError}
              compact
            />
          </>
        )}
      </CardContent>
    </Card>
  );
}

let clockReady = false;
let clockNow = 0;

function subscribeClock(onStoreChange: () => void): () => void {
  clockReady = true;
  clockNow = Date.now();
  onStoreChange();
  const timer = window.setInterval(() => {
    clockNow = Date.now();
    onStoreChange();
  }, 30_000);
  return () => window.clearInterval(timer);
}

function readClock(): number {
  return clockReady ? clockNow : 0;
}

function pickWalletId(wallets: Wallet[], preferredId: number | null): number | null {
  if (preferredId && wallets.some((wallet) => wallet.id === preferredId)) {
    return preferredId;
  }
  return wallets[0]?.id ?? null;
}

function handleWalletFailure(error: unknown, router: ReturnType<typeof useRouter>, setError: (message: string) => void) {
  if (error instanceof AuthApiError && (error.code === "UNAUTHENTICATED" || error.status === 401)) {
    router.replace("/login");
    return;
  }
  setError(walletErrorMessage(error));
}

export function walletLabel(wallet: Wallet): string {
  return wallet.displayName?.trim() || `کیف پول ${wallet.id.toLocaleString("fa-IR")}`;
}

function CreateWalletForm({
  pending,
  compact = false,
  onPending,
  onCreated,
  onError,
}: {
  pending: boolean;
  compact?: boolean;
  onPending: (pending: boolean) => void;
  onCreated: (wallet: Wallet) => void;
  onError: (message: string) => void;
}) {
  const [name, setName] = useState(compact ? "" : "کیف پول شخصی");
  const [fieldError, setFieldError] = useState("");

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) {
      return;
    }
    const displayName = name.trim();
    if (!displayName || displayName.length > 120) {
      setFieldError("نام کیف پول را وارد کنید. حداکثر ۱۲۰ نویسه.");
      return;
    }
    setFieldError("");
    onError("");
    onPending(true);
    try {
      const wallet = await createWallet(displayName);
      setName("");
      onCreated(wallet);
    } catch (caught) {
      onError(walletErrorMessage(caught));
    } finally {
      onPending(false);
    }
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={onSubmit} noValidate>
      <Field data-invalid={fieldError ? true : undefined}>
        <FieldLabel htmlFor={compact ? "wallet-name-extra" : "wallet-name"}>
          {compact ? "کیف پول تازه" : "نام کیف پول"}
        </FieldLabel>
        <Input
          id={compact ? "wallet-name-extra" : "wallet-name"}
          name="wallet-name"
          maxLength={120}
          value={name}
          aria-invalid={Boolean(fieldError)}
          className="h-12 text-base md:text-base"
          onChange={(event) => {
            setName(event.target.value);
            setFieldError("");
          }}
        />
        <FieldError>{fieldError}</FieldError>
      </Field>
      <Button type="submit" size="lg" className="h-11 w-full text-base" disabled={pending}>
        {pending ? <LoaderCircleIcon className="animate-spin" aria-hidden /> : null}
        {pending ? "در حال ساخت" : "ساخت کیف پول"}
      </Button>
    </form>
  );
}

function WalletPicker({
  wallets,
  selectedId,
  disabled,
  onSelect,
}: {
  wallets: Wallet[];
  selectedId: number | null;
  disabled: boolean;
  onSelect: (walletId: number) => void;
}) {
  return (
    <Field>
      <FieldLabel htmlFor="wallet-picker">کیف پول</FieldLabel>
      <Select
        value={selectedId ? String(selectedId) : null}
        items={Object.fromEntries(wallets.map((wallet) => [String(wallet.id), walletLabel(wallet)]))}
        onValueChange={(value) => {
          if (typeof value === "string") {
            onSelect(Number(value));
          }
        }}
        disabled={disabled}
      >
        <SelectTrigger id="wallet-picker" className="h-11 w-full text-base">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {wallets.map((wallet) => (
            <SelectItem key={wallet.id} value={String(wallet.id)}>
              {walletLabel(wallet)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
}

function ChargeForm({
  walletId,
  walletName,
  pending,
  onPending,
  onError,
}: {
  walletId: number;
  walletName: string;
  pending: boolean;
  onPending: (pending: boolean) => void;
  onError: (message: string) => void;
}) {
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("شارژ کیف پول");
  const [amountError, setAmountError] = useState("");
  const [descriptionError, setDescriptionError] = useState("");

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) {
      return;
    }
    const toman = parseTomanInput(amount);
    const trimmed = description.trim();
    if (toman === null || !isChargeToman(toman)) {
      setAmountError("مبلغ را بین ۱۰۰ تا ۱۰۰٬۰۰۰٬۰۰۰ تومان وارد کنید.");
      return;
    }
    if (!trimmed || trimmed.length > 500) {
      setDescriptionError("توضیح پرداخت را وارد کنید. حداکثر ۵۰۰ نویسه.");
      return;
    }
    setAmountError("");
    setDescriptionError("");
    onError("");
    onPending(true);
    try {
      const amountRial = tomanToRialString(toman);
      const payment = await initiateWalletCharge({
        amountRial,
        description: trimmed,
        teamId: walletId,
      });
      if (!isZarinpalPaymentUrl(payment.paymentUrl)) {
        onError("درگاه پرداخت درخواست را نپذیرفت. دوباره تلاش کنید.");
        onPending(false);
        return;
      }
      savePendingCharge({
        attemptId: payment.attemptId,
        amountRial,
        description: trimmed,
        walletId,
        walletName,
      });
      window.location.assign(payment.paymentUrl);
    } catch (caught) {
      onError(walletErrorMessage(caught));
      onPending(false);
    }
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={onSubmit} noValidate>
      <Field data-invalid={amountError ? true : undefined}>
        <FieldLabel htmlFor="charge-amount">مبلغ شارژ</FieldLabel>
        <Input
          id="charge-amount"
          name="charge-amount"
          inputMode="numeric"
          enterKeyHint="next"
          dir="ltr"
          autoComplete="off"
          placeholder={TOMAN_AMOUNT_PLACEHOLDER}
          value={amount}
          aria-invalid={Boolean(amountError)}
          className="h-12 text-base md:text-base"
          onChange={(event) => {
            const formatted = formatTomanInput(event.target.value);
            setAmount(formatted);
            setAmountError("");
            const field = event.target;
            requestAnimationFrame(() => {
              field.setSelectionRange(tomanInputCaret(formatted), tomanInputCaret(formatted));
            });
          }}
        />
        <FieldDescription>حداقل شارژ ۱۰۰ تومان است. مبلغ به درگاه زرین‌پال می‌رود.</FieldDescription>
        <FieldError>{amountError}</FieldError>
      </Field>
      <Field data-invalid={descriptionError ? true : undefined}>
        <FieldLabel htmlFor="charge-description">توضیح پرداخت</FieldLabel>
        <Textarea
          id="charge-description"
          name="charge-description"
          maxLength={500}
          value={description}
          aria-invalid={Boolean(descriptionError)}
          className="min-h-20 text-base md:text-base"
          onChange={(event) => {
            setDescription(event.target.value);
            setDescriptionError("");
          }}
        />
        <FieldError>{descriptionError}</FieldError>
      </Field>
      <Button type="submit" size="lg" className="h-11 w-full text-base" disabled={pending}>
        {pending ? <LoaderCircleIcon className="animate-spin" aria-hidden /> : null}
        {pending ? "در حال انتقال به درگاه" : "شارژ کیف پول"}
      </Button>
    </form>
  );
}

function LedgerList({
  walletId,
  owner,
  transactions,
  refunds,
  pending,
  onPending,
  onError,
  onNotice,
  onChanged,
}: {
  walletId: number | null;
  owner: boolean;
  transactions: LedgerRow[];
  refunds: RefundRow[];
  pending: boolean;
  onPending: (pending: boolean) => void;
  onError: (message: string) => void;
  onNotice: (message: string) => void;
  onChanged: () => Promise<void>;
}) {
  const reversedIds = new Set(
    transactions.filter((row) => row.type === "Reverse" && row.gatewayAttemptId !== null).map((row) => row.gatewayAttemptId),
  );

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-sm font-medium">تراکنش‌های اخیر</h2>
      {transactions.length === 0 ? (
        <p className="text-sm text-muted-foreground">تراکنشی ثبت نشده است.</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {transactions.map((transaction) => (
            <LedgerItem
              key={transaction.id}
              walletId={walletId}
              owner={owner}
              transaction={transaction}
              refunded={refunds.some((refund) => refund.transactionId === transaction.id)}
              reversed={transaction.gatewayAttemptId !== null && reversedIds.has(transaction.gatewayAttemptId)}
              pending={pending}
              onPending={onPending}
              onError={onError}
              onNotice={onNotice}
              onChanged={onChanged}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

function LedgerItem({
  walletId,
  owner,
  transaction,
  refunded,
  reversed,
  pending,
  onPending,
  onError,
  onNotice,
  onChanged,
}: {
  walletId: number | null;
  owner: boolean;
  transaction: LedgerRow;
  refunded: boolean;
  reversed: boolean;
  pending: boolean;
  onPending: (pending: boolean) => void;
  onError: (message: string) => void;
  onNotice: (message: string) => void;
  onChanged: () => Promise<void>;
}) {
  const credit = transaction.type === "GatewayCredit";
  const nowMs = useSyncExternalStore(subscribeClock, readClock, () => 0);
  const canReverse =
    owner && credit && !reversed && nowMs > 0 && nowMs - Date.parse(transaction.createdAt) < REVERSE_WINDOW_MS;
  const canRefund = owner && credit && !canReverse && !refunded;
  const negative = transaction.amount.startsWith("-");

  async function onReverse() {
    if (pending) {
      return;
    }
    onPending(true);
    onError("");
    try {
      const result = await reverseWalletCredit(transaction.id);
      onNotice(result.pending ? "برگشت در درگاه در انتظار ماند. موجودی کم شده است." : "پرداخت برگشت خورد.");
      await onChanged();
    } catch (caught) {
      onError(walletErrorMessage(caught));
    } finally {
      onPending(false);
    }
  }

  return (
    <li className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <Badge variant={credit ? "secondary" : "outline"}>{credit ? "شارژ درگاه" : "برگشت پرداخت"}</Badge>
          <time className="text-xs text-muted-foreground" dateTime={transaction.createdAt}>
            {formatTehranDate(transaction.createdAt)}
          </time>
        </div>
        <span dir="ltr" className={cn("shrink-0 text-sm", negative ? "text-destructive" : "text-positive")}>
          <bdi>تومان</bdi>{" "}
          <bdi>
            {negative ? "" : "+"}
            {formatTomanFromRialString(transaction.amount)}
          </bdi>
        </span>
      </div>
      {canReverse ? (
        <Button type="button" variant="outline" className="h-11 w-full text-base" disabled={pending} onClick={() => void onReverse()}>
          برگشت این پرداخت
        </Button>
      ) : null}
      {canRefund && walletId ? (
        <RefundForm
          walletId={walletId}
          transactionId={transaction.id}
          pending={pending}
          onPending={onPending}
          onError={onError}
          onNotice={onNotice}
          onChanged={onChanged}
        />
      ) : null}
    </li>
  );
}

function formatCardNumber(value: string): string {
  const digits = toEnglishDigits(value).replace(/\D/g, "").slice(0, CARD_LENGTH);
  return toPersianDigits(digits.replace(/(\d{4})(?=\d)/g, "$1 "));
}

function RefundForm({
  walletId,
  transactionId,
  pending,
  onPending,
  onError,
  onNotice,
  onChanged,
}: {
  walletId: number;
  transactionId: number;
  pending: boolean;
  onPending: (pending: boolean) => void;
  onError: (message: string) => void;
  onNotice: (message: string) => void;
  onChanged: () => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const [cardNumber, setCardNumber] = useState("");
  const [fieldError, setFieldError] = useState("");
  const bank = resolveBankByCard(cardNumber);
  const logoUrl = bank ? bankLogoUrl(bank) : null;

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) {
      return;
    }
    const digits = toEnglishDigits(cardNumber).replace(/\D/g, "");
    if (digits.length !== CARD_LENGTH) {
      setFieldError("شماره کارت ۱۶ رقمی را وارد کنید.");
      return;
    }
    setFieldError("");
    onError("");
    onPending(true);
    try {
      await requestWalletRefund({ walletId, transactionId, cardNumber: digits });
      setCardNumber("");
      setOpen(false);
      onNotice("درخواست بازپرداخت ثبت شد. موجودی تا بررسی اپراتور تغییر نمی‌کند.");
      await onChanged();
    } catch (caught) {
      onError(walletErrorMessage(caught));
    } finally {
      onPending(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button type="button" variant="outline" className="h-11 w-full text-base" disabled={pending} />}>
        درخواست بازپرداخت
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>درخواست بازپرداخت</DialogTitle>
          <DialogDescription>شماره کارت ۱۶ رقمی را وارد کنید. این کار موجودی را فوری عوض نمی‌کند.</DialogDescription>
        </DialogHeader>
        <form className="flex flex-col gap-4" onSubmit={onSubmit} noValidate>
          <Field data-invalid={fieldError ? true : undefined}>
            <FieldLabel htmlFor={`refund-card-${transactionId}`}>شماره کارت</FieldLabel>
            <div className="relative" dir="ltr">
              <Input
                id={`refund-card-${transactionId}`}
                name="cc-number"
                inputMode="numeric"
                enterKeyHint="done"
                dir="ltr"
                autoComplete="cc-number"
                placeholder={CARD_PLACEHOLDER}
                value={cardNumber}
                maxLength={19}
                aria-invalid={Boolean(fieldError)}
                className={cn("h-12 text-base tracking-wide [unicode-bidi:bidi-override] md:text-base", logoUrl && "ps-12")}
                onChange={(event) => {
                  setCardNumber(formatCardNumber(event.target.value));
                  setFieldError("");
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
            <FieldError>{fieldError}</FieldError>
          </Field>
          <Button type="submit" size="lg" className="h-11 w-full text-base" disabled={pending}>
            ثبت درخواست
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function RefundList({ refunds }: { refunds: RefundRow[] }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-sm font-medium">درخواست‌های بازپرداخت</h2>
      {refunds.length === 0 ? (
        <p className="text-sm text-muted-foreground">درخواستی ثبت نشده است.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {refunds.map((refund) => (
            <li key={refund.id} className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 flex-col gap-1">
                <Badge variant="outline">{REFUND_STATUS_FA[refund.status]}</Badge>
                <span className="text-xs text-muted-foreground" dir="ltr">
                  {refund.cardNumber}
                </span>
              </div>
              <span dir="ltr" className="shrink-0 text-sm">
                <bdi>تومان</bdi> <bdi>{formatTomanFromRialString(refund.amount)}</bdi>
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
