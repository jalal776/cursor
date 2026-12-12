declare module "heic-convert" {
  type HeicFormat = "JPEG" | "PNG";

  type HeicConvertOptions = {
    buffer: Uint8Array;
    format: HeicFormat;
    quality?: number;
  };

  function convert(options: HeicConvertOptions): Promise<Uint8Array>;

  export default convert;
}
