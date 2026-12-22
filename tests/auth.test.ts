import assert from "node:assert/strict";
import test from "node:test";
import { GET as getProjects, POST as createProject } from "../src/app/api/projects/route";
import { POST as importProjects } from "../src/app/api/projects/import/route";
import { DELETE as deleteProject } from "../src/app/api/projects/[id]/route";
import { POST as login } from "../src/app/api/login/route";
import { closeDb } from "../src/lib/db";
import { emptyProject } from "../src/lib/factory";

process.env.TEAM_ACCESS_PASSWORD = "team-test-password";
process.env.ADMIN_PASSWORD = "admin-test-password";

async function loginAs(name: string, password: string) {
  const res = await login(
    new Request("http://local/api/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name, password }),
    }),
  );
  const cookie = res.headers.get("set-cookie") ?? "";
  return { res, cookie: cookie.split(";")[0] ?? "" };
}

test("oautentiserade anrop mot projekt och import ger 401", async () => {
  const list = await getProjects(new Request("http://local/api/projects"));
  const imported = await importProjects(
    new Request("http://local/api/projects/import", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ projects: [] }),
    }),
  );
  assert.equal(list.status, 401);
  assert.equal(imported.status, 401);
});

test("teamlösenord ger member som kan läsa och skapa men inte ta bort", async () => {
  const { res, cookie } = await loginAs("Johan", "team-test-password");
  assert.equal(res.status, 200);
  const body = (await res.json()) as { role: string };
  assert.equal(body.role, "member");

  const created = await createProject(
    new Request("http://local/api/projects", {
      method: "POST",
      headers: { "content-type": "application/json", cookie },
      body: JSON.stringify({ project: emptyProject("Medlemsprojekt") }),
    }),
  );
  assert.equal(created.status, 201);
  const saved = (await created.json()) as { project: { id: string; createdBy: string } };
  assert.equal(saved.project.createdBy, "Johan");

  const listed = await getProjects(new Request("http://local/api/projects", { headers: { cookie } }));
  assert.equal(listed.status, 200);

  const denied = await deleteProject(new Request(`http://local/api/projects/${saved.project.id}`, { method: "DELETE", headers: { cookie } }), {
    params: Promise.resolve({ id: saved.project.id }),
  });
  assert.equal(denied.status, 403);
});

test("adminlösenord ger admin som kan ta bort projekt", async () => {
  const member = await loginAs("Ina", "team-test-password");
  const created = await createProject(
    new Request("http://local/api/projects", {
      method: "POST",
      headers: { "content-type": "application/json", cookie: member.cookie },
      body: JSON.stringify({ project: emptyProject("Adminradering") }),
    }),
  );
  const saved = (await created.json()) as { project: { id: string } };
  const admin = await loginAs("Victor", "admin-test-password");
  const adminBody = (await admin.res.json()) as { role: string };
  assert.equal(adminBody.role, "admin");
  const deleted = await deleteProject(
    new Request(`http://local/api/projects/${saved.project.id}`, { method: "DELETE", headers: { cookie: admin.cookie } }),
    { params: Promise.resolve({ id: saved.project.id }) },
  );
  assert.equal(deleted.status, 204);
});

test("för stor import avvisas", async () => {
  const { cookie } = await loginAs("Jimmi", "team-test-password");
  const huge = "x".repeat(512 * 1024 + 10);
  const oversized = await importProjects(
    new Request("http://local/api/projects/import", {
      method: "POST",
      headers: { "content-type": "application/json", cookie, "content-length": String(huge.length) },
      body: JSON.stringify({ projects: [], pad: huge }),
    }),
  );
  assert.equal(oversized.status, 413);

  const tooMany = await importProjects(
    new Request("http://local/api/projects/import", {
      method: "POST",
      headers: { "content-type": "application/json", cookie },
      body: JSON.stringify({ projects: Array.from({ length: 51 }, (_, i) => ({ id: `p${i}` })) }),
    }),
  );
  assert.equal(tooMany.status, 400);
  await closeDb();
});
