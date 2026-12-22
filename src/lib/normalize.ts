import type { AirSide, Don, Project, SystemSide } from "./types";

function normalizeDon(don: Don): Don {
  return {
    ...don,
    matmetod: typeof don.matmetod === "string" ? don.matmetod : "",
  };
}

function normalizeSide(side: SystemSide | undefined): SystemSide {
  return {
    fan: side?.fan ?? {
      speed: null,
      speedUnit: "Hz",
      frequencyHz: null,
      currentA: null,
      signalPct: null,
      totalFlow: null,
      method: "SS-EN 16211:2015",
      outdoor: "",
      filterDp: null,
      note: "",
    },
    stammar: (side?.stammar ?? []).map((stam) => ({
      ...stam,
      grenar: (stam.grenar ?? []).map((gren) => ({
        ...gren,
        don: (gren.don ?? []).map(normalizeDon),
      })),
    })),
  };
}

export function normalizeProject(project: Project): Project {
  const sample = Boolean(project.sample);
  return {
    ...project,
    address: project.address || (sample ? "Exempelvägen 12, Stockholm" : ""),
    fastighet: project.fastighet || (sample ? "Exempel 1:12" : ""),
    aggregat: project.aggregat ?? "",
    aggregatBeteckning: project.aggregatBeteckning || (sample ? "FTX01" : ""),
    tilluft: normalizeSide(project.tilluft),
    franluft: normalizeSide(project.franluft),
    createdBy: project.createdBy ?? "",
    updatedBy: project.updatedBy ?? "",
  };
}

export function defaultMatmetod(side: AirSide, value: string | undefined): string {
  const trimmed = value?.trim() ?? "";
  if (trimmed) return trimmed;
  return side === "tilluft" ? "ST1" : "ET2";
}
