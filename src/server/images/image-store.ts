import { randomBytes } from "node:crypto";
import { mkdir, readFile, rename, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

import { STORED_IMAGE_NAME, storedImageName } from "../../lib/image-limits";

type Owners = Record<string, string>;

let queue: Promise<unknown> = Promise.resolve();

/** Run owner-index writes one at a time. */
function exclusive<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task, task);
  queue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

/** Directory that holds WebP files and the owner index. */
function storageBase(): string {
  return process.env.IMAGE_STORAGE_DIR ?? path.join(process.cwd(), "storage", "uploads");
}

/** Resolve a random WebP name, or null when it could leave the storage directory. */
export function resolveStoredImage(name: string): string | null {
  if (!STORED_IMAGE_NAME.test(name)) {
    return null;
  }
  const root = path.resolve(storageBase(), "images");
  const full = path.resolve(root, name);
  if (!full.startsWith(`${root}${path.sep}`)) {
    return null;
  }
  return full;
}

/** Load the filename-to-phone index. */
async function readOwners(): Promise<Owners> {
  try {
    const raw = await readFile(path.join(storageBase(), "owners.json"), "utf8");
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }
    return parsed as Owners;
  } catch {
    return {};
  }
}

/** Replace the owner index without leaving a half-written file. */
async function writeOwners(owners: Owners): Promise<void> {
  const base = storageBase();
  await mkdir(base, { recursive: true });
  const target = path.join(base, "owners.json");
  const temporary = path.join(base, `owners.${randomBytes(8).toString("hex")}.tmp`);
  await writeFile(temporary, JSON.stringify(owners));
  try {
    await rename(temporary, target);
  } catch (error) {
    await unlink(temporary).catch(() => undefined);
    throw error;
  }
}

/** Store one WebP under a random name owned by this phone. */
export async function saveWebp(bytes: Buffer, phone: string): Promise<string> {
  const name = `${randomBytes(16).toString("hex")}.webp`;
  const full = resolveStoredImage(name);
  if (!full) {
    throw new Error("storage path was rejected");
  }
  await mkdir(path.dirname(full), { recursive: true });
  await writeFile(full, bytes);
  try {
    await exclusive(async () => {
      const owners = await readOwners();
      owners[name] = phone;
      await writeOwners(owners);
    });
  } catch (error) {
    await unlink(full).catch(() => undefined);
    throw error;
  }
  return `/uploads/images/${name}`;
}

/** Delete a file only when this phone owns it. */
export async function deleteOwned(url: string, phone: string): Promise<"deleted" | "forbidden" | "missing"> {
  const name = storedImageName(url);
  if (!name) {
    return "missing";
  }
  return exclusive(async () => {
    const owners = await readOwners();
    const owner = owners[name];
    if (!owner) {
      return "missing";
    }
    if (owner !== phone) {
      return "forbidden";
    }
    const full = resolveStoredImage(name);
    if (full) {
      await unlink(full).catch(() => undefined);
    }
    delete owners[name];
    await writeOwners(owners);
    return "deleted";
  });
}

/** Read a stored WebP, or null when the name is not a safe random file. */
export async function readWebp(name: string): Promise<Buffer | null> {
  const full = resolveStoredImage(name);
  if (!full) {
    return null;
  }
  try {
    return await readFile(full);
  } catch {
    return null;
  }
}
