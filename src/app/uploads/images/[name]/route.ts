import { readWebp } from "@/server/images/image-store";

type ImageRouteContext = {
  params: Promise<{ name: string }>;
};

/** Serve one random WebP. Names that are not 32 hex characters never touch the disk path. */
export async function GET(_request: Request, context: ImageRouteContext): Promise<Response> {
  const { name } = await context.params;
  const bytes = await readWebp(name);
  if (!bytes) {
    return new Response(null, { status: 404 });
  }
  return new Response(new Uint8Array(bytes), {
    status: 200,
    headers: {
      "Content-Type": "image/webp",
      "X-Content-Type-Options": "nosniff",
      "Content-Disposition": "inline",
      "Cache-Control": "public, max-age=31536000, immutable",
    },
  });
}
