import assert from "node:assert/strict";
import test from "node:test";
import { closeDb } from "../src/lib/db";
import { emptyProject } from "../src/lib/factory";
import { deleteProjectForViewer } from "../src/lib/project-delete";
import { getProject, listProjects, saveProject } from "../src/lib/projects";

test("delade projekt kan skapas, läsas och ändras av olika användare", async () => {
  const victor = { name: "Victor", role: "admin" as const };
  const johan = { name: "Johan", role: "member" as const };
  const created = await saveProject(victor, emptyProject("Delat testprojekt"));
  const listed = await listProjects();
  assert.equal(listed.some((project) => project.id === created.id), true);
  const loaded = await getProject(created.id);
  assert.ok(loaded);
  loaded!.name = "Uppdaterat av kollega";
  const saved = await saveProject(johan, loaded);
  assert.equal(saved.name, "Uppdaterat av kollega");
  assert.equal(saved.createdBy, "Victor");
  assert.equal(saved.updatedBy, "Johan");
  const denied = await deleteProjectForViewer(johan, created.id);
  assert.equal(denied.status, 403);
  assert.ok(await getProject(created.id));
  const allowed = await deleteProjectForViewer(victor, created.id);
  assert.equal(allowed.status, 204);
  assert.equal(await getProject(created.id), null);
  await closeDb();
});
