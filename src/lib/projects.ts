import { sql } from "./db";
import { normalizeProject } from "./normalize";
import { createSampleProject, SAMPLE_PROJECT_ID } from "./sample";
import type { TeamSession } from "./session";
import type { Project, ProjectSummary } from "./types";
import { assertProjectPayload } from "./validate";

interface ProjectRow {
  id: string;
  name: string;
  data: string;
  updated_at: string | Date;
  created_by?: string;
  updated_by?: string;
}

const SHARED = "shared";

function parseProject(data: string): Project {
  return normalizeProject(JSON.parse(data) as Project);
}

function stamp(project: Project, session: TeamSession, existing?: Project | null): Project {
  return {
    ...project,
    createdBy: existing?.createdBy || project.createdBy || session.name,
    updatedBy: session.name,
    updatedAt: new Date().toISOString(),
  };
}

async function writeShared(project: Project): Promise<void> {
  await sql(
    `insert into projects (id, owner_sub, name, data, updated_at, created_by, updated_by)
     values ($1, $2, $3, $4, $5, $6, $7)
     on conflict (id) do update set
       name = excluded.name,
       data = excluded.data,
       updated_at = excluded.updated_at,
       created_by = coalesce(nullif(projects.created_by, ''), excluded.created_by),
       updated_by = excluded.updated_by
     where projects.owner_sub = $2`,
    [
      project.id,
      SHARED,
      project.name.slice(0, 160),
      JSON.stringify(project),
      project.updatedAt,
      project.createdBy ?? "",
      project.updatedBy ?? "",
    ],
  );
}

async function migrateLegacyProjects(): Promise<void> {
  const legacy = await sql<ProjectRow>(
    "select id, name, data, updated_at from projects where owner_sub <> $1 and owner_sub <> $2",
    [SHARED, "preview:shared"],
  );
  for (const row of legacy) {
    const existing = await sql<{ id: string }>("select id from projects where owner_sub = $1 and id = $2", [SHARED, row.id]);
    if (existing[0]) continue;
    const project = parseProject(row.data);
    project.id = row.id;
    project.createdBy = project.createdBy || "Importerad";
    project.updatedBy = project.updatedBy || "Importerad";
    await writeShared(project);
  }
}

async function seedSample(): Promise<void> {
  const sample = createSampleProject();
  sample.id = `${SAMPLE_PROJECT_ID}_${SHARED}`.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 80);
  sample.createdBy = "Exempel";
  sample.updatedBy = "Exempel";
  await sql(
    `insert into projects (id, owner_sub, name, data, updated_at, created_by, updated_by)
     values ($1, $2, $3, $4, $5, $6, $7)
     on conflict (id) do nothing`,
    [sample.id, SHARED, sample.name, JSON.stringify(sample), sample.updatedAt, "Exempel", "Exempel"],
  );
}

export async function listProjects(): Promise<ProjectSummary[]> {
  await migrateLegacyProjects();
  let rows = await sql<ProjectRow>(
    "select id, name, data, updated_at, created_by, updated_by from projects where owner_sub = $1 order by updated_at desc",
    [SHARED],
  );
  if (rows.length === 0) {
    await seedSample();
    rows = await sql<ProjectRow>(
      "select id, name, data, updated_at, created_by, updated_by from projects where owner_sub = $1 order by updated_at desc",
      [SHARED],
    );
  }
  return rows.map((row) => {
    const project = parseProject(row.data);
    return {
      id: row.id,
      name: row.name,
      address: project.address ?? "",
      updatedAt: typeof row.updated_at === "string" ? row.updated_at : row.updated_at.toISOString(),
      updatedBy: row.updated_by || project.updatedBy || "",
      createdBy: row.created_by || project.createdBy || "",
      sample: Boolean(project.sample),
    };
  });
}

export async function getProject(id: string): Promise<Project | null> {
  await migrateLegacyProjects();
  const rows = await sql<ProjectRow>(
    "select id, name, data, updated_at, created_by, updated_by from projects where owner_sub = $1 and id = $2",
    [SHARED, id],
  );
  if (!rows[0]) return null;
  const project = parseProject(rows[0].data);
  project.id = rows[0].id;
  project.createdBy = rows[0].created_by || project.createdBy || "";
  project.updatedBy = rows[0].updated_by || project.updatedBy || "";
  return project;
}

export async function saveProject(session: TeamSession, input: unknown): Promise<Project> {
  const incoming = normalizeProject(assertProjectPayload(input));
  const existing = await getProject(incoming.id);
  const count = await sql<{ n: string | number }>("select count(*)::int as n from projects where owner_sub = $1", [SHARED]);
  if (!existing && Number(count[0]?.n ?? 0) >= 200) {
    throw new Error("Högst 200 projekt kan sparas.");
  }
  const project = stamp(incoming, session, existing);
  await writeShared(project);
  const saved = await getProject(project.id);
  if (!saved) throw new Error("Kunde inte spara projektet.");
  return saved;
}

export async function deleteProject(id: string): Promise<void> {
  await sql("delete from projects where owner_sub = $1 and id = $2", [SHARED, id]);
}
