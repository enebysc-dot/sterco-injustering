export type AirSide = "tilluft" | "franluft";
export type MeasureMethod = "direct" | "pressure";
export type DonStatus = "omatt" | "matt" | "injusterad" | "last";
export type WorkflowStep = 0 | 1 | 2 | 3 | 4;

export interface Don {
  id: string;
  room: string;
  designation: string;
  donType: string;
  qp: number;
  method: MeasureMethod;
  qm: number | null;
  dp: number | null;
  k: number | null;
  damper: string;
  matmetod: string;
  note: string;
  status: DonStatus;
  isReference: boolean;
}

export interface Gren {
  id: string;
  name: string;
  hasDamper: boolean;
  damper: string;
  locked: boolean;
  don: Don[];
}

export interface Stam {
  id: string;
  name: string;
  damper: string;
  locked: boolean;
  grenar: Gren[];
}

export interface FanLog {
  speed: number | null;
  speedUnit: "rpm" | "Hz";
  frequencyHz: number | null;
  currentA: number | null;
  signalPct: number | null;
  totalFlow: number | null;
  method: string;
  outdoor: string;
  filterDp: number | null;
  note: string;
}

export interface SystemSide {
  stammar: Stam[];
  fan: FanLog;
}

export interface PrepCheck {
  unitRunning: boolean;
  cleanFilters: boolean;
  allOpen: boolean;
  initialMeasured: boolean;
  toleranceChecked: boolean;
}

export interface FinalCheck {
  allMeasured: boolean;
  indexOpen: boolean;
  dampersLocked: boolean;
  fanLogged: boolean;
  balanceOk: boolean;
}

export interface Project {
  id: string;
  name: string;
  address: string;
  client: string;
  technician: string;
  cert: string;
  date: string;
  aggregat: string;
  aggregatBeteckning: string;
  fastighet: string;
  rotatingHx: boolean;
  purgeEnabled: boolean;
  notes: string;
  prep: PrepCheck;
  finalCheck: FinalCheck;
  workflowSide: AirSide;
  workflowStep: WorkflowStep;
  step2Mode: "2:1" | "2:2";
  tilluft: SystemSide;
  franluft: SystemSide;
  updatedAt: string;
  createdBy?: string;
  updatedBy?: string;
  sample?: boolean;
}

export interface ProjectSummary {
  id: string;
  name: string;
  address: string;
  updatedAt: string;
  createdBy: string;
  updatedBy: string;
  sample: boolean;
}

export type ImportSource = "protokoll" | "cad" | "ocr" | "text";

export interface ImportRow {
  id: string;
  room: string;
  designation: string;
  side: AirSide;
  stam: string;
  gren: string;
  qp: number | null;
  sourceUnit: "l/s" | "m3/h" | "";
  sourceFlow: number | null;
  confidence: "hog" | "medel" | "lag";
  raw: string;
  source: ImportSource;
  donType: string;
  page: number | null;
  flowNote: string;
}
