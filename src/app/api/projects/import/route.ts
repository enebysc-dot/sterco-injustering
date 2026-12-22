import { requireIdentity } from "../../../../../cursor/identity";
import { getProject, saveProject } from "@/lib/projects";
import { isProject } from "@/lib/validate";

function json(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: { "cache-control": "private, no-store" },
  });
}

export async function POST(request: Request) {
  const identity = await requireIdentity(request);
  if (identity instanceof Response) return identity;
  try {
    const body = (await request.json()) as { projects?: unknown };
    const incoming = Array.isArray(body.projects) ? body.projects : [];
    let imported = 0;
    for (const item of incoming) {
      if (!isProject(item)) continue;
      const existing = await getProject(identity, item.id);
      if (existing) continue;
      await saveProject(identity, item);
      imported += 1;
    }
    return json({ imported });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Kunde inte importera lokala projekt.";
    return json({ error: message }, 400);
  }
}
