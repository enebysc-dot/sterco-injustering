import { accessConfigured, createSessionCookie, requestIsSecure, roleForPassword } from "@/lib/session";
import { PayloadError, readJsonBody } from "@/lib/limits";

export async function POST(request: Request) {
  if (!accessConfigured()) {
    return Response.json({ error: "Appen är låst tills lösenorden är konfigurerade." }, { status: 503 });
  }
  try {
    const body = (await readJsonBody(request, 8 * 1024)) as { name?: unknown; password?: unknown };
    const name = typeof body.name === "string" ? body.name.trim().slice(0, 40) : "";
    const password = typeof body.password === "string" ? body.password : "";
    if (!name || !password) {
      return Response.json({ error: "Ange namn och lösenord." }, { status: 400 });
    }
    const role = roleForPassword(password);
    if (!role) {
      return Response.json({ error: "Fel lösenord." }, { status: 401 });
    }
    const cookie = await createSessionCookie({ name, role }, requestIsSecure(request));
    return Response.json(
      { name, role, admin: role === "admin" },
      { headers: { "set-cookie": cookie, "cache-control": "private, no-store" } },
    );
  } catch (error) {
    const status = error instanceof PayloadError ? error.status : 400;
    const message = error instanceof Error ? error.message : "Kunde inte logga in.";
    return Response.json({ error: message }, { status });
  }
}
