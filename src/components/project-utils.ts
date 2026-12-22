import type { AirSide, Don, Gren, Project, Stam } from "@/lib/types";

export function cloneProject(project: Project): Project {
  return structuredClone(project);
}

export function updateDon(project: Project, side: AirSide, donId: string, patch: Partial<Don>): Project {
  const next = cloneProject(project);
  for (const stam of next[side].stammar) {
    for (const gren of stam.grenar) {
      const don = gren.don.find((d) => d.id === donId);
      if (don) Object.assign(don, patch);
    }
  }
  return next;
}

export function setReference(project: Project, side: AirSide, grenId: string, donId: string): Project {
  const next = cloneProject(project);
  for (const stam of next[side].stammar) {
    const gren = stam.grenar.find((g) => g.id === grenId);
    if (!gren) continue;
    for (const don of gren.don) don.isReference = don.id === donId;
  }
  return next;
}

export function findDon(project: Project, side: AirSide, donId: string): { stam: Stam; gren: Gren; don: Don } | null {
  for (const stam of project[side].stammar) {
    for (const gren of stam.grenar) {
      const don = gren.don.find((d) => d.id === donId);
      if (don) return { stam, gren, don };
    }
  }
  return null;
}
