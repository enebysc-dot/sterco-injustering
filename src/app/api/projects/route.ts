import { emptyProject } from "@/lib/factory";
import { PayloadError, PROJECT_MAX_BYTES, readJsonBody } from "@/lib/limits";
import { listProjects, saveProject } from "@/lib/projects";
import { requireSession } from "@/lib/session";

function json(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: { "cache-control": "private, no-store" },
  });
}

export async function GET(request: Request) {
  const session = await requireSession(request);
  if (session instanceof Response) return session;
  try {
    const projects = await listProjects();
    return json({ projects });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Kunde inte läsa projekt.";
    return json({ error: message }, 500);
  }
}

export async function POST(request: Request) {
  const session = await requireSession(request);
  if (session instanceof Response) return session;
  try {
    const body = (await readJsonBody(request, PROJECT_MAX_BYTES)) as { name?: string; project?: unknown };
    const project = body.project ?? emptyProject(typeof body.name === "string" && body.name.trim() ? body.name.trim() : undefined);
    const saved = await saveProject(session, project);
    return json({ project: saved }, 201);
  } catch (error) {
    const status = error instanceof PayloadError ? error.status : 400;
    const message = error instanceof Error ? error.message : "Kunde inte skapa projekt.";
    return json({ error: message }, status);
  }
}
