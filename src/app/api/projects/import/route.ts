import {
  countTerminals,
  IMPORT_MAX_BYTES,
  IMPORT_MAX_PROJECTS,
  MAX_TERMINALS_PER_PROJECT,
  PayloadError,
  readJsonBody,
} from "@/lib/limits";
import { getProject, saveProject } from "@/lib/projects";
import { requireSession } from "@/lib/session";
import { isProject } from "@/lib/validate";

function json(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: { "cache-control": "private, no-store" },
  });
}

export async function POST(request: Request) {
  const session = await requireSession(request);
  if (session instanceof Response) return session;
  try {
    const body = (await readJsonBody(request, IMPORT_MAX_BYTES)) as { projects?: unknown };
    const incoming = Array.isArray(body.projects) ? body.projects : [];
    if (incoming.length > IMPORT_MAX_PROJECTS) {
      return json({ error: "Högst 50 projekt kan importeras åt gången." }, 400);
    }
    let imported = 0;
    for (const item of incoming) {
      if (!isProject(item)) continue;
      if (countTerminals(item) > MAX_TERMINALS_PER_PROJECT) {
        return json({ error: "Ett projekt har för många don." }, 400);
      }
      const existing = await getProject(item.id);
      if (existing) continue;
      await saveProject(session, item);
      imported += 1;
    }
    return json({ imported });
  } catch (error) {
    const status = error instanceof PayloadError ? error.status : 400;
    const message = error instanceof Error ? error.message : "Kunde inte importera lokala projekt.";
    return json({ error: message }, status);
  }
}
