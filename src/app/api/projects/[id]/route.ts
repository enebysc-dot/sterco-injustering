import { requireIdentity } from "../../../../../cursor/identity";
import { deleteProjectForViewer } from "@/lib/project-delete";
import { getProject, saveProject } from "@/lib/projects";

function json(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: { "cache-control": "private, no-store" },
  });
}

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const identity = await requireIdentity(request);
  if (identity instanceof Response) return identity;
  const { id } = await context.params;
  const project = await getProject(identity, id);
  if (!project) return json({ error: "Projektet hittades inte." }, 404);
  return json({ project });
}

export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  const identity = await requireIdentity(request);
  if (identity instanceof Response) return identity;
  const { id } = await context.params;
  try {
    const body = (await request.json()) as { project?: unknown };
    const incoming = body.project;
    if (!incoming || typeof incoming !== "object") return json({ error: "Ogiltigt projekt." }, 400);
    const saved = await saveProject(identity, { ...(incoming as object), id });
    return json({ project: saved });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Kunde inte spara.";
    return json({ error: message }, 400);
  }
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const identity = await requireIdentity(request);
  if (identity instanceof Response) return identity;
  const { id } = await context.params;
  const result = await deleteProjectForViewer(identity, id);
  if (result.status === 403) return json({ error: result.error }, 403);
  return new Response(null, { status: 204, headers: { "cache-control": "private, no-store" } });
}
