import { api, AuthApiError } from "@/lib/api-client";

export type WalletRole = "owner" | "admin" | "member" | "viewer";

export type Wallet = {
  id: number;
  displayName: string | null;
  role: WalletRole;
};

export type WalletBalance = {
  teamId: number;
  available: string;
  restricted: string;
};

export type LedgerRow = {
  id: number;
  type: "GatewayCredit" | "Reverse";
  amount: string;
  availableBalanceAfter: string;
  restrictedBalanceAfter: string;
  gatewayAttemptId: number | null;
  createdAt: string;
};

export type RefundStatus = "pending" | "processing" | "paid" | "rejected" | "failed";

export type RefundRow = {
  id: number;
  transactionId: number;
  amount: string;
  status: RefundStatus;
  cardNumber: string;
  createdAt: string;
};

export type WalletSnapshot = {
  wallets: Wallet[];
  selectedId: number | null;
  balance: WalletBalance | null;
  transactions: LedgerRow[];
  refunds: RefundRow[];
};

const ROLES: WalletRole[] = ["owner", "admin", "member", "viewer"];
const LEDGER_TYPES: LedgerRow["type"][] = ["GatewayCredit", "Reverse"];
const REFUND_STATUSES: RefundStatus[] = ["pending", "processing", "paid", "rejected", "failed"];

/** List wallets the signed-in user belongs to. An empty list is valid. */
export async function listWallets(): Promise<Wallet[]> {
  const data = await api<{ wallets?: unknown }>("/api/v1/wallets");
  return Array.isArray(data.wallets) ? data.wallets.flatMap((item) => readWallet(item) ?? []) : [];
}

/** Create a wallet owned by the current user. */
export async function createWallet(displayName: string): Promise<Wallet> {
  const data = await api<{ wallet?: unknown }>("/api/v1/wallets", {
    method: "POST",
    body: JSON.stringify({ displayName }),
  });
  const wallet = readWallet(data.wallet);
  if (!wallet) {
    throw new AuthApiError(500, "INTERNAL", null);
  }
  return wallet;
}

/** Read available and restricted rial balances as decimal strings. */
export async function readWalletBalance(walletId: number): Promise<WalletBalance> {
  const data = await api<{ balance?: unknown }>(`/api/v1/wallets/${walletId}`);
  return readBalance(data.balance, walletId);
}

/** Newest ledger rows first. */
export async function listWalletTransactions(walletId: number): Promise<LedgerRow[]> {
  const data = await api<{ transactions?: unknown }>(`/api/v1/wallets/${walletId}/transactions?limit=50`);
  return Array.isArray(data.transactions) ? data.transactions.flatMap((item) => readLedgerRow(item) ?? []) : [];
}

/** Newest refund requests first. Card numbers are already masked. */
export async function listWalletRefunds(walletId: number): Promise<RefundRow[]> {
  const data = await api<{ refunds?: unknown }>(`/api/v1/wallets/${walletId}/refunds`);
  return Array.isArray(data.refunds) ? data.refunds.flatMap((item) => readRefund(item) ?? []) : [];
}

/** Start a Zarinpal charge. Amount is a rial digit string. */
export async function initiateWalletCharge(input: {
  amountRial: string;
  description: string;
  teamId: number;
}): Promise<{ attemptId: number; paymentUrl: string }> {
  const data = await api<{ attemptId?: unknown; paymentUrl?: unknown }>("/api/v1/payments/zarinpal/initiate", {
    method: "POST",
    body: JSON.stringify({
      amount: input.amountRial,
      description: input.description,
      teamId: input.teamId,
    }),
  });
  if (typeof data.paymentUrl !== "string" || !data.paymentUrl) {
    throw new AuthApiError(502, "GATEWAY_REJECTED", null);
  }
  return {
    attemptId: typeof data.attemptId === "number" ? data.attemptId : 0,
    paymentUrl: data.paymentUrl,
  };
}

/** Void a recent successful credit. pending means the gateway timed out after the ledger debit. */
export function reverseWalletCredit(transactionId: number): Promise<{ reversed: boolean; pending: boolean }> {
  return api<{ reversed: boolean; pending: boolean }>("/api/v1/payments/zarinpal/reverse", {
    method: "POST",
    body: JSON.stringify({ transactionId }),
  });
}

/** Store a manual refund request. Does not change the ledger. */
export async function requestWalletRefund(input: {
  walletId: number;
  transactionId: number;
  cardNumber: string;
}): Promise<RefundRow> {
  const data = await api<{ refund?: unknown }>(`/api/v1/wallets/${input.walletId}/refunds`, {
    method: "POST",
    body: JSON.stringify({ transactionId: input.transactionId, cardNumber: input.cardNumber }),
  });
  const refund = readRefund(data.refund);
  if (!refund) {
    throw new AuthApiError(500, "INTERNAL", null);
  }
  return refund;
}

function readWallet(value: unknown): Wallet | null {
  if (!value || typeof value !== "object") {
    return null;
  }
  const record = value as { id?: unknown; displayName?: unknown; role?: unknown };
  if (typeof record.id !== "number" || !ROLES.includes(record.role as WalletRole)) {
    return null;
  }
  return {
    id: record.id,
    displayName: typeof record.displayName === "string" ? record.displayName : null,
    role: record.role as WalletRole,
  };
}

function readBalance(value: unknown, teamId: number): WalletBalance {
  if (!value || typeof value !== "object") {
    return { teamId, available: "0", restricted: "0" };
  }
  const record = value as { teamId?: unknown; available?: unknown; restricted?: unknown };
  return {
    teamId: typeof record.teamId === "number" ? record.teamId : teamId,
    available: typeof record.available === "string" ? record.available : "0",
    restricted: typeof record.restricted === "string" ? record.restricted : "0",
  };
}

function readLedgerRow(value: unknown): LedgerRow | null {
  if (!value || typeof value !== "object") {
    return null;
  }
  const record = value as Partial<LedgerRow>;
  if (
    typeof record.id !== "number" ||
    !LEDGER_TYPES.includes(record.type as LedgerRow["type"]) ||
    typeof record.amount !== "string" ||
    typeof record.createdAt !== "string"
  ) {
    return null;
  }
  return {
    id: record.id,
    type: record.type as LedgerRow["type"],
    amount: record.amount,
    availableBalanceAfter: typeof record.availableBalanceAfter === "string" ? record.availableBalanceAfter : "0",
    restrictedBalanceAfter: typeof record.restrictedBalanceAfter === "string" ? record.restrictedBalanceAfter : "0",
    gatewayAttemptId: typeof record.gatewayAttemptId === "number" ? record.gatewayAttemptId : null,
    createdAt: record.createdAt,
  };
}

function readRefund(value: unknown): RefundRow | null {
  if (!value || typeof value !== "object") {
    return null;
  }
  const record = value as Partial<RefundRow>;
  if (
    typeof record.id !== "number" ||
    typeof record.transactionId !== "number" ||
    typeof record.amount !== "string" ||
    !REFUND_STATUSES.includes(record.status as RefundStatus) ||
    typeof record.cardNumber !== "string" ||
    typeof record.createdAt !== "string"
  ) {
    return null;
  }
  return {
    id: record.id,
    transactionId: record.transactionId,
    amount: record.amount,
    status: record.status as RefundStatus,
    cardNumber: record.cardNumber,
    createdAt: record.createdAt,
  };
}
