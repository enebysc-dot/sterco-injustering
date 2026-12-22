import type { Project } from "./types";

const MAX_JSON = 1_500_000;

export function isProject(value: unknown): value is Project {
  if (!value || typeof value !== "object") return false;
  const p = value as Project;
  return (
    typeof p.id === "string" &&
    p.id.length > 0 &&
    p.id.length < 80 &&
    typeof p.name === "string" &&
    typeof p.updatedAt === "string" &&
    !!p.tilluft &&
    !!p.franluft &&
    Array.isArray(p.tilluft.stammar) &&
    Array.isArray(p.franluft.stammar)
  );
}

export function assertProjectPayload(value: unknown): Project {
  const raw = JSON.stringify(value ?? null);
  if (raw.length > MAX_JSON) {
    throw new Error("Projektet är för stort att spara.");
  }
  if (!isProject(value)) {
    throw new Error("Ogiltigt projekt.");
  }
  return value;
}
