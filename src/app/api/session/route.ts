import { handleSession } from "@/server/images/handle-upload";

/** Create the image-upload session cookie after the client signs in. */
export function POST(request: Request): Promise<Response> {
  return handleSession(request);
}
