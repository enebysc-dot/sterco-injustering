import { PayloadError, PROJECT_MAX_BYTES, readJsonBody } from "@/lib/limits";
import { deleteProjectForViewer } from "@/lib/project-delete";
import { getProject, saveProject } from "@/lib/projects";
import { requireSession } from "@/lib/session";

function json(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: { "cache-control": "private, no-store" },
  });
}

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const session = await requireSession(request);
  if (session instanceof Response) return session;
  const { id } = await context.params;
  const project = await getProject(id);
  if (!project) return json({ error: "Projektet hittades inte." }, 404);
  return json({ project });
}

export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  const session = await requireSession(request);
  if (session instanceof Response) return session;
  const { id } = await context.params;
  try {
    const body = (await readJsonBody(request, PROJECT_MAX_BYTES)) as { project?: unknown };
    const incoming = body.project;
    if (!incoming || typeof incoming !== "object") return json({ error: "Ogiltigt projekt." }, 400);
    const saved = await saveProject(session, { ...(incoming as object), id });
    return json({ project: saved });
  } catch (error) {
    const status = error instanceof PayloadError ? error.status : 400;
    const message = error instanceof Error ? error.message : "Kunde inte spara.";
    return json({ error: message }, status);
  }
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const session = await requireSession(request);
  if (session instanceof Response) return session;
  const { id } = await context.params;
  const result = await deleteProjectForViewer(session, id);
  if (result.status === 403) return json({ error: result.error }, 403);
  return new Response(null, { status: 204, headers: { "cache-control": "private, no-store" } });
}
