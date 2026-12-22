import { newId } from "./format";
import type { AirSide, ImportRow } from "./types";

export interface SpatialItem {
  str: string;
  x: number;
  y: number;
  w: number;
  h: number;
  page: number;
  conf?: number;
}

export interface CadLabel {
  designation: string;
  donType: string;
  side: AirSide;
  qp: number | null;
  sourceFlow: number | null;
  flowNote: string;
  raw: string;
  x: number;
  y: number;
  page: number;
  conf: number;
}

const ROOM_WORDS = [
  "STÄD",
  "STAD",
  "RWC",
  "WC",
  "KONTOR",
  "PASSAGE",
  "FÖRRÅD",
  "FORRAD",
  "EXP",
  "ENTRÉ",
  "ENTRE",
  "PAUSRUM",
  "TEKNIKRUM",
  "TELERUM",
  "FLÄKTRUM",
  "FLAKTRUM",
  "INCHECKNING",
  "VINDFÅNG",
  "VINDFANG",
  "VILRUM",
  "TRAPPHALL",
  "ELRUM",
  "DISP",
  "FÖRRUM",
  "FORRUM",
];

export function looksLikeCadDrawing(text: string, pageWidth: number, pageHeight: number): boolean {
  const t = text.toUpperCase();
  const landscape = pageWidth > pageHeight * 1.15;
  const cues = [
    "FÖRKLARINGAR",
    "FORKLARINGAR",
    "PLANRITNING",
    "LUFTBEHANDLING",
    "FLÖDESSCHEMA",
    "FLODESSCHEMA",
    "TILLUFTSDON",
    "FRÅNLUFTSDON",
    "FRANLUFTSDON",
    "RELATIONSHANDLING",
  ];
  const hits = cues.filter((cue) => t.includes(cue)).length;
  return hits >= 2 || (landscape && hits >= 1);
}

export function looksLikeProtocol(text: string): boolean {
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const flowLines = lines.filter((line) => /\d+(?:[.,]\d+)?\s*(l\s*\/\s*s|m(?:3|³)\s*\/\s*h)/i.test(line)).length;
  return /injusteringsprotokoll|beteckning\s+rum/i.test(text) || flowLines >= 3;
}

export function normalizeCadText(raw: string): string {
  return raw
    .replace(/[|\[\]{}()]/g, " ")
    .replace(/[Øø]/g, " ")
    .replace(/×/g, "x")
    .replace(/[=~]/g, "-")
    .replace(/FD\s*4\s*1/gi, "FD41")
    .replace(/FD\s*4\s*2/gi, "FD42")
    .replace(/TD\s*2\s*4/gi, "TD24")
    .replace(/TD\s*2\s*6/gi, "TD26")
    .replace(/FD(\d{2})(\d{3}x)/gi, "FD$1-$2")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeDesignationToken(token: string): string {
  let t = token.toUpperCase().replace(/\s+/g, "");
  t = t.replace(/^[0O6Q]D/, "ÖD");
  t = t.replace(/^[17I]BA/, "TBA");
  t = t.replace(/^F0/, "FD");
  t = t.replace(/^T0/, "TD");
  t = t.replace(/FD4\s*1/, "FD41");
  t = t.replace(/TD2\s*4/, "TD24");
  t = t.replace(/FDS1/, "FD51");
  t = t.replace(/FDL2/, "FD42");
  return t;
}

export function isCadNoise(text: string): boolean {
  const t = normalizeCadText(text).toUpperCase();
  if (!t) return true;
  if (/^(SP|LD|RL|TH|LB|LV|LK|CL)\b/.test(t)) return true;
  if (/\b(SP|LD|RL)\d{2}/.test(t)) return true;
  if (/^[TF]\d[- ]?\d/.test(t) && !/^(TD|FD)/.test(t)) return true;
  if (/\bCL\s*\d{3,4}\b/.test(t)) return true;
  if (/FÖRKLARING|PLANRITNING|SKALA|METER|GODKÄND|RELATION|STOCKHOLM|UPPDRAG|RITAD AV|TEKNIKOMR/.test(t)) return true;
  if (/^\+?\d+[.,]\d{2}$/.test(t)) return true;
  return false;
}

function plausibleFlow(qp: number | null): number | null {
  if (qp == null || !Number.isFinite(qp) || qp <= 0) return null;
  if (qp > 400) {
    const trimmed = Math.floor(qp / 10);
    if (trimmed > 0 && trimmed <= 400) return trimmed;
    return null;
  }
  return qp;
}

export function parseCadFlow(text: string): { qp: number | null; sourceFlow: number | null; flowNote: string } {
  const t = normalizeCadText(text)
    .replace(/,/g, ".")
    .replace(/\/\s*([0-9]*)S\b/gi, "/$1" + "5")
    .replace(/-\/\s*([0-9]*)S\b/gi, "-/$1" + "5");
  const pair = t.match(/(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)/);
  if (pair) {
    const qp = plausibleFlow(Math.max(Number(pair[2]), Number(pair[4])));
    return { qp, sourceFlow: qp, flowNote: pair[0] };
  }
  const rangeSlash = t.match(/(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)\s*\/\s*-?/);
  if (rangeSlash) {
    const qp = plausibleFlow(Number(rangeSlash[2]));
    return { qp, sourceFlow: qp, flowNote: rangeSlash[0] };
  }
  const slashRange = t.match(/[-~]\s*\/\s*(\d+(?:\.\d+)?)\s*-\s*(\d+(?:\.\d+)?)/);
  if (slashRange) {
    const qp = plausibleFlow(Number(slashRange[2]));
    return { qp, sourceFlow: qp, flowNote: slashRange[0] };
  }
  const slash = t.match(/[-~]\s*\/\s*(\d+(?:\.\d+)?)/) ?? t.match(/(\d+(?:\.\d+)?)\s*\/\s*-/);
  if (slash) {
    const qp = plausibleFlow(Number(slash[1]));
    return { qp, sourceFlow: qp, flowNote: slash[0] };
  }
  const unit = t.match(/(\d+(?:\.\d+)?)\s*(l\s*\/\s*s|m(?:3|³)\s*\/\s*h)/i);
  if (unit) {
    const sourceFlow = Number(unit[1]);
    const qp = plausibleFlow(unit[2].toLowerCase().startsWith("m") ? Math.round((sourceFlow / 3.6) * 10) / 10 : sourceFlow);
    return { qp, sourceFlow, flowNote: unit[0] };
  }
  return { qp: null, sourceFlow: null, flowNote: "" };
}

function donMeta(designation: string): { side: AirSide; donType: string } {
  const d = designation.toUpperCase();
  if (d.includes("TBA") || d.startsWith("TD") || /^\d+XTD/.test(d) || /^\d+XTBA/.test(d)) {
    return { side: "tilluft", donType: d.includes("TBA") ? "Tilluftsbaffel" : "Tilluftsdon" };
  }
  if (d.includes("ÖD") || d.includes("OD")) {
    return { side: "franluft", donType: "Överluftsdon" };
  }
  return { side: "franluft", donType: "Frånluftsdon" };
}

export function parseCadLabel(text: string, item: Pick<SpatialItem, "x" | "y" | "page" | "conf">): CadLabel | null {
  if (isCadNoise(text)) return null;
  const normalized = normalizeCadText(text);
  const match = normalized.match(
    /(?:(\d+)\s*[xX]\s*)?((?:[0O6QÖ]?D|TD|FD|TBA|[17I]BA)\s*-?\s*\d{1,3}(?:\s*[-xX]\s*[\dA-Z.-]+)*)/i,
  );
  if (!match) return null;
  const count = match[1] ? `${match[1]}x` : "";
  let designation = `${count}${normalizeDesignationToken(match[2])}`.replace(/--F?\d+$/i, "").replace(/-+$/g, "");
  designation = designation.replace(/-F\d+$/i, "").replace(/-EX$/i, "");
  if (!/(TD|FD|ÖD|TBA)/.test(designation)) return null;
  if (/^(SP|LD|RL)/.test(designation)) return null;
  if (/^(?:\d+X)?(?:TD|FD|ÖD)-?\d{1,2}$/.test(designation)) return null;
  if (/^FD\d{3}$/.test(designation)) return null;
  if (/^(TD|FD|ÖD)\d{1,2}$/.test(designation) && !/\d{2,3}-\d{2,3}/.test(designation)) {
    // Keep short OCR fragments only when a flow is present; they stay low confidence later.
  }
  const flow = parseCadFlow(normalized);
  const meta = donMeta(designation);
  return {
    designation,
    donType: meta.donType,
    side: meta.side,
    qp: flow.qp,
    sourceFlow: flow.sourceFlow,
    flowNote: flow.flowNote,
    raw: text,
    x: item.x,
    y: item.y,
    page: item.page,
    conf: item.conf ?? 70,
  };
}

function dist(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function clusterRooms(items: SpatialItem[]): { x: number; y: number; page: number; room: string }[] {
  const rooms: { x: number; y: number; page: number; room: string }[] = [];
  for (const item of items) {
    const normalized = item.str.toUpperCase().replace(/O/g, "0").replace(/[^A-Z0-9]/g, "");
    const code = normalized.match(/P[01]\d{3}/);
    if (!code) continue;
    const nearby = items
      .filter((other) => other.page === item.page && dist(item, other) < 80)
      .map((other) => other.str.toUpperCase());
    const word = ROOM_WORDS.find((name) => nearby.some((part) => part.includes(name)) || item.str.toUpperCase().includes(name));
    rooms.push({
      x: item.x,
      y: item.y,
      page: item.page,
      room: word ? `${code[0]} ${word === "STAD" ? "STÄD" : word}` : code[0],
    });
  }
  return rooms;
}

function nearestRoom(
  label: CadLabel,
  rooms: { x: number; y: number; page: number; room: string }[],
): string {
  let best = "";
  let bestDist = 280;
  for (const room of rooms) {
    if (room.page !== label.page) continue;
    const d = dist(label, room);
    if (d < bestDist) {
      bestDist = d;
      best = room.room;
    }
  }
  return best;
}

function confidenceOf(label: CadLabel, room: string): ImportRow["confidence"] {
  let score = 0;
  if (label.designation) score += 2;
  if (label.qp != null) score += 2;
  if (room) score += 1;
  if (label.conf >= 70) score += 1;
  if (score >= 5) return "hog";
  if (score >= 3) return "medel";
  return "lag";
}

export function cadLabelsToRows(
  labels: CadLabel[],
  rooms: { x: number; y: number; page: number; room: string }[],
): ImportRow[] {
  const unique: CadLabel[] = [];
  for (const label of labels) {
    const dup = unique.find(
      (other) =>
        other.page === label.page &&
        other.designation === label.designation &&
        dist(other, label) < 28,
    );
    if (dup) {
      if ((label.qp != null && dup.qp == null) || label.conf > dup.conf) {
        Object.assign(dup, label);
      }
      continue;
    }
    unique.push({ ...label });
  }

  return unique.map((label) => {
    const room = nearestRoom(label, rooms);
    return {
      id: newId("imp"),
      room,
      designation: label.designation,
      side: label.side,
      stam: "",
      gren: "",
      qp: label.qp,
      sourceUnit: label.qp != null ? "l/s" : "",
      sourceFlow: label.sourceFlow,
      confidence: confidenceOf(label, room),
      raw: label.raw,
      source: "cad" as const,
      donType: label.donType,
      page: label.page,
      flowNote: label.flowNote,
    };
  });
}

export function parseCadItems(items: SpatialItem[]): ImportRow[] {
  const labels: CadLabel[] = [];
  const used = new Set<number>();
  const sorted = [...items].sort((a, b) => a.page - b.page || a.y - b.y || a.x - b.x);

  for (let i = 0; i < sorted.length; i++) {
    if (used.has(i)) continue;
    const item = sorted[i];
    const neighbors = sorted
      .map((other, idx) => ({ other, idx }))
      .filter(({ other, idx }) => idx !== i && other.page === item.page && Math.abs(other.x - item.x) < 90 && other.y >= item.y - 8 && other.y - item.y < 36);
    const combined = [item.str, ...neighbors.map(({ other }) => other.str)].join(" ");
    const label = parseCadLabel(combined, item) ?? parseCadLabel(item.str, item);
    if (!label) continue;
    used.add(i);
    for (const { idx } of neighbors) used.add(idx);
    labels.push(label);
  }

  return cadLabelsToRows(labels, clusterRooms(items));
}

export function summarizeImport(rows: ImportRow[]): {
  tilluft: number;
  franluft: number;
  tillQp: number;
  franQp: number;
} {
  return rows.reduce(
    (acc, row) => {
      if (row.side === "tilluft") {
        acc.tilluft += 1;
        acc.tillQp += row.qp ?? 0;
      } else {
        acc.franluft += 1;
        acc.franQp += row.qp ?? 0;
      }
      return acc;
    },
    { tilluft: 0, franluft: 0, tillQp: 0, franQp: 0 },
  );
}
