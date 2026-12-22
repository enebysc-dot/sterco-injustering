import assert from "node:assert/strict";
import test from "node:test";
import { closeDb } from "../src/lib/db";
import { emptyProject } from "../src/lib/factory";
import { deleteProjectForViewer } from "../src/lib/project-delete";
import { getProject, listProjects, saveProject } from "../src/lib/projects";
import type { VerifiedIdentity } from "../cursor/identity";

function viewer(email: string, sub: string, teamRole?: "admin" | "member"): VerifiedIdentity {
  const team = teamRole
    ? { appVisibility: "team" as const, teamId: 1, teamRole }
    : { appVisibility: "private" as const };
  return {
    verified: true,
    simulated: false,
    token: "",
    sub,
    email,
    emailVerified: true,
    name: email,
    idp: { provider: "cursor", sub },
    stage: "production",
    expiresAt: new Date(),
    claims: {},
    kind: "person",
    userId: 1,
    ...team,
  } as VerifiedIdentity;
}

test("delade projekt kan skapas, läsas och ändras av olika användare", async () => {
  const victor = viewer("victor@sterco.se", "user:victor");
  const johan = viewer("johan.kene@sterco.se", "user:johan");
  const created = await saveProject(victor, emptyProject("Delat testprojekt"));
  const listed = await listProjects(johan);
  assert.equal(listed.some((project) => project.id === created.id), true);
  const loaded = await getProject(johan, created.id);
  assert.ok(loaded);
  loaded!.name = "Uppdaterat av kollega";
  const saved = await saveProject(johan, loaded);
  assert.equal(saved.name, "Uppdaterat av kollega");
  assert.equal(saved.createdBy, "victor@sterco.se");
  assert.equal(saved.updatedBy, "johan.kene@sterco.se");
  const denied = await deleteProjectForViewer(johan, created.id);
  assert.equal(denied.status, 403);
  assert.ok(await getProject(victor, created.id));
  const allowed = await deleteProjectForViewer(victor, created.id);
  assert.equal(allowed.status, 204);
  assert.equal(await getProject(victor, created.id), null);
  await closeDb();
});
