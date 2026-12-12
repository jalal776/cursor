/** A rejected upload, with an HTTP status and a stable code for tests. */
export class ImageProcessError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, message: string, status: number) {
    super(message);
    this.name = "ImageProcessError";
    this.code = code;
    this.status = status;
  }
}
