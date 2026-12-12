import { handleImageDelete, handleImageUpload } from "@/server/images/handle-upload";

/** Convert one confirmed crop to WebP and store it for the signed-in phone. */
export function POST(request: Request): Promise<Response> {
  return handleImageUpload(request);
}

/** Delete a stored WebP owned by the signed-in phone. */
export function DELETE(request: Request): Promise<Response> {
  return handleImageDelete(request);
}
