import { strict as assert } from "node:assert";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, beforeEach, describe, test } from "node:test";

import convert from "heic-convert";
import sharp from "sharp";

import { fittedPreviewSize, IMAGE_MAX_BYTES, IMAGE_PREVIEW_MAX_EDGE } from "../../lib/image-limits";
import { ImageProcessError } from "./errors";
import { handleImageDelete, handleImageUpload, handleSession } from "./handle-upload";
import { deleteOwned, readWebp, resolveStoredImage } from "./image-store";
import { processImage } from "./process-image";
import { hitRateLimit, resetRateLimits } from "./rate-limit";
import { IMAGE_SESSION_COOKIE, phoneFromCookieHeader, readPhone, signPhone } from "./session";

const SECRET = "test-secret-value-0123456789";
const PHONE = "09120000000";
const OTHER = "09121111111";

let storageDir = "";

/** Build a solid square JPEG the processor can accept. */
async function squareJpeg(size = 320, color: { r: number; g: number; b: number } = { r: 180, g: 40, b: 40 }): Promise<Buffer> {
  return sharp({
    create: { width: size, height: size, channels: 3, background: color },
  })
    .jpeg()
    .toBuffer();
}

/** Signed cookie header for a phone. */
function cookieFor(phone: string): string {
  return `${IMAGE_SESSION_COOKIE}=${signPhone(phone)}`;
}

/** Copy bytes into a standalone ArrayBuffer the File constructor accepts. */
function filePart(bytes: Uint8Array): ArrayBuffer {
  const copy = new ArrayBuffer(bytes.byteLength);
  new Uint8Array(copy).set(bytes);
  return copy;
}

/** POST a file and ignore its name and MIME, the way a hostile client would. */
async function upload(bytes: Uint8Array, phone: string, name = "note.txt", type = "text/plain"): Promise<Response> {
  const form = new FormData();
  form.set("image", new File([filePart(bytes)], name, { type }));
  return handleImageUpload(
    new Request("http://localhost/api/images/upload", {
      method: "POST",
      headers: { cookie: cookieFor(phone) },
      body: form,
    }),
  );
}

before(async () => {
  storageDir = await mkdtemp(join(tmpdir(), "avatar-upload-"));
  process.env.IMAGE_STORAGE_DIR = storageDir;
  process.env.IMAGE_UPLOAD_SECRET = SECRET;
});

after(async () => {
  await rm(storageDir, { recursive: true, force: true });
});

beforeEach(() => {
  resetRateLimits();
});

describe("processImage", () => {
  test("converts a square JPEG to a 500 WebP", async () => {
    const webp = await processImage(await squareJpeg());
    const meta = await sharp(webp).metadata();
    assert.equal(meta.format, "webp");
    assert.equal(meta.width, 500);
    assert.equal(meta.height, 500);
  });

  test("keeps transparency from a PNG", async () => {
    const png = await sharp({
      create: {
        width: 320,
        height: 320,
        channels: 4,
        background: { r: 20, g: 80, b: 200, alpha: 0.4 },
      },
    })
      .png()
      .toBuffer();
    const webp = await processImage(png);
    const meta = await sharp(webp).metadata();
    assert.equal(meta.format, "webp");
    assert.equal(meta.width, 500);
    assert.equal(meta.height, 500);
    assert.equal(meta.hasAlpha, true);
  });

  test("applies EXIF orientation before resizing", async () => {
    const column = await sharp({
      create: { width: 40, height: 320, channels: 3, background: { r: 0, g: 0, b: 255 } },
    })
      .png()
      .toBuffer();
    const base = await sharp({
      create: { width: 320, height: 320, channels: 3, background: { r: 220, g: 30, b: 30 } },
    })
      .composite([{ input: column, left: 0, top: 0 }])
      .jpeg()
      .toBuffer();
    const tagged = await sharp(base).withMetadata({ orientation: 6 }).toBuffer();
    const webp = await processImage(tagged);
    const raw = await sharp(webp).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const pixel = (x: number, y: number) => {
      const index = (y * raw.info.width + x) * raw.info.channels;
      return { r: raw.data[index] ?? 0, b: raw.data[index + 2] ?? 0 };
    };
    const bottom = pixel(250, 490);
    const top = pixel(250, 16);
    assert.ok(top.b > top.r, "oriented image should move the blue strip to the top");
    assert.ok(bottom.r > bottom.b, "oriented image should leave the bottom red");
  });

  test("rejects a file larger than 5 MB", async () => {
    const bytes = Buffer.alloc(IMAGE_MAX_BYTES + 1);
    bytes[0] = 0xff;
    bytes[1] = 0xd8;
    bytes[2] = 0xff;
    await assert.rejects(() => processImage(bytes), (error: unknown) => {
      assert.ok(error instanceof ImageProcessError);
      assert.equal(error.code, "too-large");
      return true;
    });
  });

  test("rejects an image smaller than 300", async () => {
    const jpeg = await sharp({
      create: { width: 200, height: 200, channels: 3, background: "red" },
    })
      .jpeg()
      .toBuffer();
    await assert.rejects(() => processImage(jpeg), (error: unknown) => {
      assert.ok(error instanceof ImageProcessError);
      assert.equal(error.code, "too-small");
      return true;
    });
  });

  test("rejects a non-square crop", async () => {
    const jpeg = await sharp({
      create: { width: 400, height: 320, channels: 3, background: "green" },
    })
      .jpeg()
      .toBuffer();
    await assert.rejects(() => processImage(jpeg), (error: unknown) => {
      assert.ok(error instanceof ImageProcessError);
      assert.equal(error.code, "not-square");
      return true;
    });
  });

  test("rejects truncated JPEG bytes", async () => {
    await assert.rejects(() => processImage(Buffer.from([0xff, 0xd8, 0xff, 0xd9])), (error: unknown) => {
      assert.ok(error instanceof ImageProcessError);
      assert.equal(error.code, "corrupt");
      return true;
    });
  });

  test("rejects bytes that are not a real image", async () => {
    await assert.rejects(() => processImage(Buffer.from("not an image")), (error: unknown) => {
      assert.ok(error instanceof ImageProcessError);
      assert.equal(error.code, "unsupported");
      return true;
    });
  });

  test("rejects too many pixels", { timeout: 60_000 }, async () => {
    const jpeg = await sharp({
      create: { width: 5000, height: 4000, channels: 3, background: "blue" },
    })
      .jpeg({ quality: 30 })
      .toBuffer();
    await assert.rejects(() => processImage(jpeg), (error: unknown) => {
      assert.ok(error instanceof ImageProcessError);
      assert.ok(error.code === "too-many-pixels" || error.code === "too-large-dimensions");
      return true;
    });
  });

  test("decodes a real HEIC and rejects it until it is cropped square", async () => {
    const heic = await readFile(new URL("./fixtures/sample.heic", import.meta.url));
    await assert.rejects(() => processImage(heic), (error: unknown) => {
      assert.ok(error instanceof ImageProcessError);
      assert.equal(error.code, "not-square");
      return true;
    });

    const decoded = await convert({ buffer: heic, format: "JPEG" });
    const square = await sharp(Buffer.from(decoded)).extract({ left: 240, top: 0, width: 960, height: 960 }).jpeg().toBuffer();
    const webp = await processImage(square);
    const meta = await sharp(webp).metadata();
    assert.equal(meta.format, "webp");
    assert.equal(meta.width, 500);
    assert.equal(meta.height, 500);
  });
});

describe("session", () => {
  test("rejects a missing or tampered cookie", () => {
    const token = signPhone(PHONE);
    assert.equal(readPhone(token), PHONE);
    assert.equal(readPhone(`${token}x`), null);
    assert.equal(readPhone(undefined), null);
    assert.equal(phoneFromCookieHeader(null), null);
    assert.equal(phoneFromCookieHeader("other=1"), null);
    assert.equal(phoneFromCookieHeader(`${IMAGE_SESSION_COOKIE}=${token}`), PHONE);
  });

  test("refuses to sign when the secret is missing", async () => {
    delete process.env.IMAGE_UPLOAD_SECRET;
    try {
      const response = await handleSession(
        new Request("http://localhost/api/session", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ phone: PHONE }),
        }),
      );
      assert.equal(response.status, 500);
    } finally {
      process.env.IMAGE_UPLOAD_SECRET = SECRET;
    }
  });
});

describe("upload route", () => {
  test("rejects an upload without a session", async () => {
    const response = await handleImageUpload(new Request("http://localhost/api/images/upload", { method: "POST" }));
    assert.equal(response.status, 401);
  });

  test("stores a WebP when the name and MIME type lie", async () => {
    const response = await upload(await squareJpeg(), PHONE, "portrait.png", "image/jpeg");
    assert.equal(response.status, 200);
    const payload = (await response.json()) as { success: boolean; data: { url: string; format: string; width: number; height: number } };
    assert.equal(payload.success, true);
    assert.equal(payload.data.format, "webp");
    assert.equal(payload.data.width, 500);
    assert.equal(payload.data.height, 500);
    assert.match(payload.data.url, /^\/uploads\/images\/[a-f0-9]{32}\.webp$/);

    const name = payload.data.url.slice("/uploads/images/".length);
    const stored = await readWebp(name);
    assert.ok(stored);
    const meta = await sharp(stored).metadata();
    assert.equal(meta.width, 500);
    assert.equal(meta.height, 500);
    assert.equal(meta.format, "webp");

    const forbidden = await handleImageDelete(
      new Request("http://localhost/api/images/upload", {
        method: "DELETE",
        headers: { cookie: cookieFor(OTHER), "content-type": "application/json" },
        body: JSON.stringify({ url: payload.data.url }),
      }),
    );
    assert.equal(forbidden.status, 403);
    assert.equal(await deleteOwned(payload.data.url, OTHER), "forbidden");

    const removed = await handleImageDelete(
      new Request("http://localhost/api/images/upload", {
        method: "DELETE",
        headers: { cookie: cookieFor(PHONE), "content-type": "application/json" },
        body: JSON.stringify({ url: payload.data.url }),
      }),
    );
    assert.equal(removed.status, 200);
    assert.equal(await readWebp(name), null);
  });

  test("ignores path traversal in stored names", async () => {
    assert.equal(resolveStoredImage("../owners.json"), null);
    assert.equal(resolveStoredImage("..\\owners.json"), null);
    assert.equal(await readWebp("../../package.json"), null);
    assert.equal(await deleteOwned("/uploads/images/../secret.webp", PHONE), "missing");
  });
});

describe("preview size", () => {
  test("keeps a small image and caps a large square", () => {
    assert.deepEqual(fittedPreviewSize(320, 320), { width: 320, height: 320 });
    assert.deepEqual(fittedPreviewSize(4096, 4096), {
      width: IMAGE_PREVIEW_MAX_EDGE,
      height: IMAGE_PREVIEW_MAX_EDGE,
    });
  });

  test("does not shrink either edge below 300", () => {
    const fitted = fittedPreviewSize(400, 3000);
    assert.ok(fitted.width >= 300);
    assert.ok(fitted.height >= 300);
    assert.ok(Math.max(fitted.width, fitted.height) <= 3000);
  });
});

describe("rate limit", () => {
  test("blocks the next hit after the limit", () => {
    assert.equal(hitRateLimit("phone:test", 2, 60_000, 1_000), false);
    assert.equal(hitRateLimit("phone:test", 2, 60_000, 1_100), false);
    assert.equal(hitRateLimit("phone:test", 2, 60_000, 1_200), true);
  });
});
