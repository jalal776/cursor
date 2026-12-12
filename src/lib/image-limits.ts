/** Shared upload limits for the browser preview and the server. */
export const IMAGE_MAX_BYTES = 5 * 1024 * 1024;

/** Shortest accepted edge after orientation, in pixels. */
export const IMAGE_MIN_EDGE = 300;

/** Longest accepted edge after orientation, in pixels. */
export const IMAGE_MAX_EDGE = 4096;

/** Reject decompression bombs above 16 megapixels. */
export const IMAGE_MAX_PIXELS = 16_777_216;

export const IMAGE_OUTPUT_EDGE = 500;

export const IMAGE_WEBP_QUALITY = 85;

export const IMAGE_WEBP_EFFORT = 6;

/** Extra bytes allowed for the multipart wrapper around a 5 MB file. */
export const IMAGE_MULTIPART_OVERHEAD = 64 * 1024;

export const STORED_IMAGE_NAME = /^[a-f0-9]{32}\.webp$/;

const STORED_IMAGE_URL = /^\/uploads\/images\/([a-f0-9]{32}\.webp)$/;

/** Pull the random file name out of a stored avatar URL. */
export function storedImageName(url: string): string | null {
  return STORED_IMAGE_URL.exec(url)?.[1] ?? null;
}
