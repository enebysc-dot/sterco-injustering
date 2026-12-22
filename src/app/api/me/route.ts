import { accessConfigured, requireSession } from "@/lib/session";

export async function GET(request: Request) {
  if (!accessConfigured()) {
    return Response.json({ error: "locked" }, { status: 503, headers: { "cache-control": "private, no-store" } });
  }
  const session = await requireSession(request);
  if (session instanceof Response) return session;
  return Response.json(
    {
      name: session.name,
      email: "",
      admin: session.role === "admin",
      role: session.role,
    },
    { headers: { "cache-control": "private, no-store" } },
  );
}
