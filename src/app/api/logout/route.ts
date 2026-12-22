import { clearSessionCookie, requestIsSecure } from "@/lib/session";

export async function POST(request: Request) {
  return Response.json(
    { ok: true },
    { headers: { "set-cookie": clearSessionCookie(requestIsSecure(request)), "cache-control": "private, no-store" } },
  );
}
