import { newId, todayIso } from "./format";
import type { Don, FanLog, Gren, Project, Stam, SystemSide } from "./types";

export function emptyFan(): FanLog {
  return {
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
  };
}

export function emptyDon(partial?: Partial<Don>): Don {
  return {
    id: newId("don"),
    room: "",
    designation: "",
    donType: "",
    qp: 0,
    method: "direct",
    qm: null,
    dp: null,
    k: null,
    damper: "100 %",
    matmetod: "",
    note: "",
    status: "omatt",
    isReference: false,
    ...partial,
  };
}

export function emptyGren(name = "Gren 1"): Gren {
  return {
    id: newId("gren"),
    name,
    hasDamper: true,
    damper: "Öppet",
    locked: false,
    don: [],
  };
}

export function emptyStam(name = "Stam 1"): Stam {
  return {
    id: newId("stam"),
    name,
    damper: "Öppet",
    locked: false,
    grenar: [emptyGren("Gren 1")],
  };
}

export function emptySide(): SystemSide {
  return { stammar: [emptyStam("Stam 1")], fan: emptyFan() };
}

export function emptyProject(name = "Nytt injusteringsprojekt"): Project {
  return {
    id: newId("prj"),
    name,
    address: "",
    client: "",
    technician: "",
    cert: "",
    date: todayIso(),
    aggregat: "FTX",
    aggregatBeteckning: "",
    fastighet: "",
    rotatingHx: true,
    purgeEnabled: false,
    notes: "",
    prep: {
      unitRunning: false,
      cleanFilters: false,
      allOpen: false,
      initialMeasured: false,
      toleranceChecked: false,
    },
    finalCheck: {
      allMeasured: false,
      indexOpen: false,
      dampersLocked: false,
      fanLogged: false,
      balanceOk: false,
    },
    workflowSide: "tilluft",
    workflowStep: 0,
    step2Mode: "2:1",
    tilluft: emptySide(),
    franluft: emptySide(),
    updatedAt: new Date().toISOString(),
    createdBy: "",
    updatedBy: "",
  };
}
