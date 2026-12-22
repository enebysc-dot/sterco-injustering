import { isProjectAdmin } from "./access";
import { deleteProject } from "./projects";
import type { VerifiedIdentity } from "../../cursor/identity";

export async function deleteProjectForViewer(
  identity: VerifiedIdentity,
  id: string,
): Promise<{ status: 204 | 403; error?: string }> {
  if (!isProjectAdmin(identity)) {
    return { status: 403, error: "Endast admin kan ta bort projekt." };
  }
  await deleteProject(identity, id);
  return { status: 204 };
}
