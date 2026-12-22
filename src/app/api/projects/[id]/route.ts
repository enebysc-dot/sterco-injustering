import { requireIdentity } from "../../../../../cursor/identity";
import { deleteProject, getProject, saveProject } from "@/lib/projects";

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
  const project = await getProject(identity.sub, identity.stage, id);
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
    const saved = await saveProject(identity.sub, identity.stage, { ...(incoming as object), id });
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
  await deleteProject(identity.sub, identity.stage, id);
  return new Response(null, { status: 204, headers: { "cache-control": "private, no-store" } });
}
