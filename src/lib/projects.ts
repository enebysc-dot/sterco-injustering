import { sql } from "./db";
import { viewerLabel } from "./access";
import { normalizeProject } from "./normalize";
import { createSampleProject, SAMPLE_PROJECT_ID } from "./sample";
import type { Project, ProjectSummary } from "./types";
import { assertProjectPayload } from "./validate";
import type { VerifiedIdentity } from "../../cursor/identity";

interface ProjectRow {
  id: string;
  name: string;
  data: string;
  updated_at: string | Date;
  created_by?: string;
  updated_by?: string;
}

function sharedKey(stage: string): string {
  return stage === "preview" ? "preview:shared" : "shared";
}

function legacyOwnerKey(sub: string, stage: string): string {
  return stage === "preview" ? `preview:${sub}` : sub;
}

function parseProject(data: string): Project {
  return normalizeProject(JSON.parse(data) as Project);
}

function stamp(project: Project, identity: VerifiedIdentity, existing?: Project | null): Project {
  const label = viewerLabel(identity);
  return {
    ...project,
    createdBy: existing?.createdBy || project.createdBy || label,
    updatedBy: label,
    updatedAt: new Date().toISOString(),
  };
}

async function writeShared(stage: string, project: Project): Promise<void> {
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
      sharedKey(stage),
      project.name.slice(0, 160),
      JSON.stringify(project),
      project.updatedAt,
      project.createdBy ?? "",
      project.updatedBy ?? "",
    ],
  );
}

async function migrateLegacyProjects(sub: string, stage: string): Promise<void> {
  const legacy = await sql<ProjectRow>(
    "select id, name, data, updated_at from projects where owner_sub = $1",
    [legacyOwnerKey(sub, stage)],
  );
  for (const row of legacy) {
    const existing = await sql<{ id: string }>(
      "select id from projects where owner_sub = $1 and id = $2",
      [sharedKey(stage), row.id],
    );
    if (existing[0]) continue;
    const project = parseProject(row.data);
    project.id = row.id;
    project.createdBy = project.createdBy || "Importerad";
    project.updatedBy = project.updatedBy || "Importerad";
    await writeShared(stage, project);
  }
}

async function seedSample(stage: string): Promise<void> {
  const sample = createSampleProject();
  sample.id = `${SAMPLE_PROJECT_ID}_${sharedKey(stage)}`.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 80);
  sample.createdBy = "Exempel";
  sample.updatedBy = "Exempel";
  await sql(
    `insert into projects (id, owner_sub, name, data, updated_at, created_by, updated_by)
     values ($1, $2, $3, $4, $5, $6, $7)
     on conflict (id) do nothing`,
    [sample.id, sharedKey(stage), sample.name, JSON.stringify(sample), sample.updatedAt, "Exempel", "Exempel"],
  );
}

export async function listProjects(identity: VerifiedIdentity): Promise<ProjectSummary[]> {
  await migrateLegacyProjects(identity.sub, identity.stage);
  let rows = await sql<ProjectRow>(
    "select id, name, data, updated_at, created_by, updated_by from projects where owner_sub = $1 order by updated_at desc",
    [sharedKey(identity.stage)],
  );
  if (rows.length === 0) {
    await seedSample(identity.stage);
    rows = await sql<ProjectRow>(
      "select id, name, data, updated_at, created_by, updated_by from projects where owner_sub = $1 order by updated_at desc",
      [sharedKey(identity.stage)],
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

export async function getProject(identity: VerifiedIdentity, id: string): Promise<Project | null> {
  await migrateLegacyProjects(identity.sub, identity.stage);
  const rows = await sql<ProjectRow>(
    "select id, name, data, updated_at, created_by, updated_by from projects where owner_sub = $1 and id = $2",
    [sharedKey(identity.stage), id],
  );
  if (!rows[0]) return null;
  const project = parseProject(rows[0].data);
  project.id = rows[0].id;
  project.createdBy = rows[0].created_by || project.createdBy || "";
  project.updatedBy = rows[0].updated_by || project.updatedBy || "";
  return project;
}

export async function saveProject(identity: VerifiedIdentity, input: unknown): Promise<Project> {
  const incoming = normalizeProject(assertProjectPayload(input));
  const existing = await getProject(identity, incoming.id);
  const count = await sql<{ n: string | number }>(
    "select count(*)::int as n from projects where owner_sub = $1",
    [sharedKey(identity.stage)],
  );
  if (!existing && Number(count[0]?.n ?? 0) >= 200) {
    throw new Error("Högst 200 projekt kan sparas.");
  }
  const project = stamp(incoming, identity, existing);
  await writeShared(identity.stage, project);
  const saved = await getProject(identity, project.id);
  if (!saved) throw new Error("Kunde inte spara projektet.");
  return saved;
}

export async function deleteProject(identity: VerifiedIdentity, id: string): Promise<void> {
  await sql("delete from projects where owner_sub = $1 and id = $2", [sharedKey(identity.stage), id]);
}
