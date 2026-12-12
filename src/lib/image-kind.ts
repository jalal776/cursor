export type ImageKind = "jpeg" | "png" | "heif";

const HEIF_BRANDS = new Set(["heic", "heix", "hevc", "hevx", "heim", "heis", "heif", "mif1", "msf1"]);
const AVIF_BRANDS = new Set(["avif", "avis"]);

/** Read four ASCII characters, or an empty string when the slice is short. */
function ascii(bytes: Uint8Array, offset: number): string {
  if (offset + 4 > bytes.length) {
    return "";
  }
  return String.fromCharCode(bytes[offset], bytes[offset + 1], bytes[offset + 2], bytes[offset + 3]);
}

/** Read a big-endian unsigned 32-bit length. */
function readU32(bytes: Uint8Array, offset: number): number {
  if (offset + 4 > bytes.length) {
    return 0;
  }
  return ((bytes[offset] << 24) | (bytes[offset + 1] << 16) | (bytes[offset + 2] << 8) | bytes[offset + 3]) >>> 0;
}

/** Detect JPEG, PNG, or HEIC/HEIF from magic bytes. Extension and MIME are ignored. */
export function detectImageKind(bytes: Uint8Array): ImageKind | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "jpeg";
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "png";
  }
  if (ascii(bytes, 4) !== "ftyp") {
    return null;
  }

  const boxSize = readU32(bytes, 0);
  const end = Math.min(bytes.length, boxSize >= 16 ? boxSize : bytes.length);
  let heif = false;
  for (let offset = 8; offset + 4 <= end; offset += 4) {
    const brand = ascii(bytes, offset);
    if (AVIF_BRANDS.has(brand)) {
      return null;
    }
    if (HEIF_BRANDS.has(brand)) {
      heif = true;
    }
  }
  return heif ? "heif" : null;
}
