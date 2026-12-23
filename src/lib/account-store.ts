const STORAGE_KEY = "account";
const RECENT_LIMIT = 20;

const SAMPLE_TRANSACTIONS: AccountTransaction[] = [
  {
    id: "sample-deposit-today",
    type: "deposit",
    amountRial: 100_000,
    createdAt: "2026-12-11T07:15:00.000Z",
  },
  {
    id: "sample-deposit-120",
    type: "deposit",
    amountRial: 1_200_000,
    createdAt: "2026-12-10T08:30:00.000Z",
  },
  {
    id: "sample-withdraw-35",
    type: "withdraw",
    amountRial: 350_000,
    createdAt: "2026-12-09T15:10:00.000Z",
  },
  {
    id: "sample-deposit-50",
    type: "deposit",
    amountRial: 500_000,
    createdAt: "2026-12-08T11:00:00.000Z",
  },
  {
    id: "sample-withdraw-azr",
    type: "withdraw",
    amountRial: 50_000,
    createdAt: "2026-12-01T09:00:00.000Z",
  },
  {
    id: "sample-deposit-dey",
    type: "deposit",
    amountRial: 250_000,
    createdAt: "2026-01-10T08:00:00.000Z",
  },
];

const listeners = new Set<() => void>();
let cachedRaw: string | null | undefined;
let cachedAccount: Account | null = null;

export type TransactionType = "deposit" | "withdraw";

export type AccountTransaction = {
  id: string;
  type: TransactionType;
  amountRial: number;
  createdAt: string;
};

export type Account = {
  phone: string;
  name: string;
  avatarDataUrl: string | null;
  balanceRial: number;
  transactions: AccountTransaction[];
};

type AccountStore = {
  phone: string;
  accounts: Record<string, Account>;
};

/** Open or resume the account for this mobile, and make it the current session. */
export function signIn(phone: string): Account {
  const store = readStore();
  const account = store.accounts[phone] ?? emptyAccount(phone);
  store.phone = phone;
  store.accounts[phone] = account;
  writeStore(store);
  return account;
}

/** Drop the local current-account pointer after the API session ends. */
export function signOut(): void {
  const store = readStore();
  store.phone = "";
  writeStore(store);
}

/** Open a local profile when the API session is live but this browser has no stored phone. */
export function resumeFromPublicUser(user: { phone: string; fullName: string | null }): Account {
  const store = readStore();
  const current = accountFromStore(store);
  if (current) {
    return current;
  }
  const account = emptyAccount(user.phone);
  if (user.fullName) {
    account.name = user.fullName;
  }
  store.phone = user.phone;
  store.accounts[user.phone] = account;
  writeStore(store);
  return account;
}

/** Current session, or null when nobody is signed in. */
export function readAccount(): Account | null {
  if (typeof window === "undefined") {
    return null;
  }
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (raw === cachedRaw) {
    return cachedAccount;
  }
  cachedRaw = raw;
  cachedAccount = accountFromStore(readStore());
  return cachedAccount;
}

/** Re-read when this browser tab writes the account. */
export function subscribeAccount(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Add the demo ledger once so the wallet list is visible. */
export function ensureSampleTransactions(account: Account): Account {
  const missing = SAMPLE_TRANSACTIONS.filter(
    (sample) => !account.transactions.some((item) => item.id === sample.id),
  );
  if (missing.length === 0) {
    return account;
  }

  const balanceRial = account.balanceRial + signedTotal(missing);
  const next: Account = {
    ...account,
    balanceRial,
    transactions: [...account.transactions, ...missing]
      .sort((left, right) => right.createdAt.localeCompare(left.createdAt))
      .slice(0, RECENT_LIMIT),
  };
  persist(next);
  return next;
}
export function saveProfile(
  account: Account,
  profile: { name: string; avatarDataUrl: string | null },
): Account {
  const next: Account = {
    ...account,
    name: profile.name.trim(),
    avatarDataUrl: profile.avatarDataUrl,
  };
  persist(next);
  return next;
}

/** Record a deposit or withdrawal and update the stored Rial balance. */
export function applyMoneyRequest(
  account: Account,
  type: TransactionType,
  amountRial: number,
): Account {
  if (!Number.isSafeInteger(amountRial) || amountRial <= 0) {
    throw new Error("مبلغ معتبر نیست.");
  }
  if (type === "withdraw" && amountRial > account.balanceRial) {
    throw new Error("موجودی کافی نیست.");
  }

  const balanceRial = type === "deposit" ? account.balanceRial + amountRial : account.balanceRial - amountRial;
  const transaction: AccountTransaction = {
    id: crypto.randomUUID(),
    type,
    amountRial,
    createdAt: new Date().toISOString(),
  };
  const next: Account = {
    ...account,
    balanceRial,
    transactions: [transaction, ...account.transactions].slice(0, RECENT_LIMIT),
  };
  persist(next);
  return next;
}

function emptyAccount(phone: string): Account {
  return {
    phone,
    name: "",
    avatarDataUrl: null,
    balanceRial: signedTotal(SAMPLE_TRANSACTIONS),
    transactions: SAMPLE_TRANSACTIONS,
  };
}

function signedTotal(transactions: AccountTransaction[]): number {
  return transactions.reduce(
    (sum, item) => sum + (item.type === "deposit" ? item.amountRial : -item.amountRial),
    0,
  );
}

function persist(account: Account): void {
  const store = readStore();
  store.phone = account.phone;
  store.accounts[account.phone] = account;
  writeStore(store);
}

function readStore(): AccountStore {
  if (typeof window === "undefined") {
    return { phone: "", accounts: {} };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { phone: "", accounts: {} };
    }
    return normalizeStore(JSON.parse(raw));
  } catch {
    return { phone: "", accounts: {} };
  }
}

function writeStore(store: AccountStore): void {
  const raw = JSON.stringify(store);
  window.localStorage.setItem(STORAGE_KEY, raw);
  cachedRaw = raw;
  cachedAccount = accountFromStore(store);
  for (const listener of listeners) {
    listener();
  }
}

function accountFromStore(store: AccountStore): Account | null {
  if (!store.phone) {
    return null;
  }
  return store.accounts[store.phone] ?? null;
}

function normalizeStore(value: unknown): AccountStore {
  if (!value || typeof value !== "object") {
    return { phone: "", accounts: {} };
  }
  const record = value as { phone?: unknown; accounts?: unknown };
  const phone = typeof record.phone === "string" ? record.phone : "";
  const accounts: Record<string, Account> = {};
  if (record.accounts && typeof record.accounts === "object") {
    for (const [key, item] of Object.entries(record.accounts)) {
      const account = normalizeAccount(item, key);
      if (account) {
        accounts[account.phone] = account;
      }
    }
  }
  return { phone: accounts[phone] ? phone : "", accounts };
}

function normalizeAccount(value: unknown, phone: string): Account | null {
  if (!value || typeof value !== "object") {
    return null;
  }
  const record = value as Partial<Account>;
  const savedPhone = typeof record.phone === "string" ? record.phone : phone;
  if (!savedPhone) {
    return null;
  }
  return {
    phone: savedPhone,
    name: typeof record.name === "string" ? record.name : "",
    avatarDataUrl: typeof record.avatarDataUrl === "string" ? record.avatarDataUrl : null,
    balanceRial:
      typeof record.balanceRial === "number" && record.balanceRial >= 0 ? Math.trunc(record.balanceRial) : 0,
    transactions: Array.isArray(record.transactions) ? record.transactions.filter(isTransaction) : [],
  };
}

function isTransaction(value: unknown): value is AccountTransaction {
  if (!value || typeof value !== "object") {
    return false;
  }
  const item = value as Partial<AccountTransaction>;
  return (
    typeof item.id === "string" &&
    (item.type === "deposit" || item.type === "withdraw") &&
    typeof item.amountRial === "number" &&
    item.amountRial > 0 &&
    typeof item.createdAt === "string"
  );
}
