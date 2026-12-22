import { sql } from "./db";
import { createSampleProject, SAMPLE_PROJECT_ID } from "./sample";
import type { Project, ProjectSummary } from "./types";
import { normalizeProject } from "./normalize";
import { assertProjectPayload } from "./validate";

interface ProjectRow {
  id: string;
  name: string;
  data: string;
  updated_at: string | Date;
}

function ownerKey(sub: string, stage: string): string {
  return stage === "preview" ? `preview:${sub}` : sub;
}

function parseProject(data: string): Project {
  return normalizeProject(JSON.parse(data) as Project);
}

export async function listProjects(sub: string, stage: string): Promise<ProjectSummary[]> {
  const owner = ownerKey(sub, stage);
  let rows = await sql<ProjectRow>(
    "select id, name, data, updated_at from projects where owner_sub = $1 order by updated_at desc",
    [owner],
  );
  if (rows.length === 0) {
    const sample = createSampleProject();
    const sampleId = `${SAMPLE_PROJECT_ID}_${owner}`.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 80);
    sample.id = sampleId;
    await sql(
      "insert into projects (id, owner_sub, name, data, updated_at) values ($1, $2, $3, $4, $5) on conflict (id) do nothing",
      [sampleId, owner, sample.name, JSON.stringify(sample), sample.updatedAt],
    );
    rows = await sql<ProjectRow>(
      "select id, name, data, updated_at from projects where owner_sub = $1 order by updated_at desc",
      [owner],
    );
  }
  return rows.map((row) => {
    const project = parseProject(row.data);
    return {
      id: row.id,
      name: row.name,
      address: project.address ?? "",
      updatedAt: typeof row.updated_at === "string" ? row.updated_at : row.updated_at.toISOString(),
      sample: Boolean(project.sample),
    };
  });
}

export async function getProject(sub: string, stage: string, id: string): Promise<Project | null> {
  const rows = await sql<ProjectRow>(
    "select id, name, data, updated_at from projects where owner_sub = $1 and id = $2",
    [ownerKey(sub, stage), id],
  );
  if (!rows[0]) return null;
  const project = parseProject(rows[0].data);
  project.id = rows[0].id;
  return project;
}

export async function saveProject(sub: string, stage: string, input: unknown): Promise<Project> {
  const project = normalizeProject(assertProjectPayload(input));
  const owner = ownerKey(sub, stage);
  const count = await sql<{ n: string | number }>(
    "select count(*)::int as n from projects where owner_sub = $1",
    [owner],
  );
  const n = Number(count[0]?.n ?? 0);
  const existing = await getProject(sub, stage, project.id);
  if (!existing && n >= 80) {
    throw new Error("Högst 80 projekt kan sparas.");
  }
  project.updatedAt = new Date().toISOString();
  await sql(
    `insert into projects (id, owner_sub, name, data, updated_at)
     values ($1, $2, $3, $4, $5)
     on conflict (id) do update set name = excluded.name, data = excluded.data, updated_at = excluded.updated_at
     where projects.owner_sub = $2`,
    [project.id, owner, project.name.slice(0, 160), JSON.stringify(project), project.updatedAt],
  );
  const saved = await getProject(sub, stage, project.id);
  if (!saved) throw new Error("Kunde inte spara projektet.");
  return saved;
}

export async function deleteProject(sub: string, stage: string, id: string): Promise<void> {
  await sql("delete from projects where owner_sub = $1 and id = $2", [ownerKey(sub, stage), id]);
}
