/** Shared upload limits for the browser preview and the server. */
export const IMAGE_MAX_BYTES = 5 * 1024 * 1024;

/** Shortest accepted edge after orientation, in pixels. */
export const IMAGE_MIN_EDGE = 300;

/** Longest accepted edge after orientation, in pixels. */
export const IMAGE_MAX_EDGE = 4096;

/** Longest edge kept for the crop preview, so a second full-size decode is not retained. */
export const IMAGE_PREVIEW_MAX_EDGE = 1600;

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

/** Shrink a large bitmap for preview without dropping either edge below the minimum. */
export function fittedPreviewSize(width: number, height: number): { width: number; height: number } {
  const longest = Math.max(width, height);
  if (longest <= IMAGE_PREVIEW_MAX_EDGE) {
    return { width, height };
  }

  const scale = IMAGE_PREVIEW_MAX_EDGE / longest;
  let nextWidth = Math.max(1, Math.round(width * scale));
  let nextHeight = Math.max(1, Math.round(height * scale));
  const shortest = Math.min(nextWidth, nextHeight);
  if (shortest < IMAGE_MIN_EDGE) {
    const restore = IMAGE_MIN_EDGE / shortest;
    nextWidth = Math.max(1, Math.round(nextWidth * restore));
    nextHeight = Math.max(1, Math.round(nextHeight * restore));
  }
  return { width: nextWidth, height: nextHeight };
}
