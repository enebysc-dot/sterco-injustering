import { requireIdentity } from "../../../../cursor/identity";
import { listProjects, saveProject } from "@/lib/projects";
import { emptyProject } from "@/lib/factory";

function json(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: { "cache-control": "private, no-store" },
  });
}

export async function GET(request: Request) {
  const identity = await requireIdentity(request);
  if (identity instanceof Response) return identity;
  try {
    const projects = await listProjects(identity.sub, identity.stage);
    return json({ projects });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Kunde inte läsa projekt.";
    return json({ error: message }, 500);
  }
}

export async function POST(request: Request) {
  const identity = await requireIdentity(request);
  if (identity instanceof Response) return identity;
  try {
    const body = (await request.json().catch(() => ({}))) as { name?: string; project?: unknown };
    const project = body.project ?? emptyProject(typeof body.name === "string" && body.name.trim() ? body.name.trim() : undefined);
    const saved = await saveProject(identity.sub, identity.stage, project);
    return json({ project: saved }, 201);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Kunde inte skapa projekt.";
    return json({ error: message }, 400);
  }
}
