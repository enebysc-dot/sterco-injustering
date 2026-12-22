import { deleteProject } from "./projects";
import type { TeamSession } from "./session";

export async function deleteProjectForViewer(
  session: TeamSession,
  id: string,
): Promise<{ status: 204 | 403; error?: string }> {
  if (session.role !== "admin") {
    return { status: 403, error: "Endast admin kan ta bort projekt." };
  }
  await deleteProject(id);
  return { status: 204 };
}
