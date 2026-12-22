import { newId } from "./format";
import type { AirSide, ImportRow } from "./types";

const DESIGNATION = /\b((?:TD|FD|TF|FF|ST|SF)[- ]?\d{1,3}[A-Z]?|[TF][- ]?\d{1,3}[A-Z]?)\b/i;
const FLOW = /(\d+(?:[.,]\d+)?)\s*(l\s*\/\s*s|l\/sek|m(?:3|³|\^3)\s*\/\s*h)/i;
const BARE_FLOW = /(?:^|[;\t|])\s*(\d+(?:[.,]\d+)?)\s*(?=$|[;\t|])/;

const ROOM_WORDS = [
  "sovrum",
  "kök",
  "kok",
  "badrum",
  "bad",
  "dusch",
  "wc",
  "toalett",
  "vardagsrum",
  "allrum",
  "hall",
  "entré",
  "entre",
  "tvätt",
  "tvatt",
  "tork",
  "förråd",
  "forrad",
  "klädkammare",
  "kladkammare",
  "städ",
  "stad",
  "arbetsrum",
  "kontor",
  "matplats",
  "pentry",
  "garage",
];

export function m3hToLs(value: number): number {
  return value / 3.6;
}

function parseNum(raw: string): number {
  return Number(raw.replace(",", "."));
}

function detectSide(text: string, designation: string): AirSide {
  const t = text.toLowerCase();
  if (/\bfrånluft\b|\bfranluft\b|\bfrån\b/.test(t)) return "franluft";
  if (/\btilluft\b/.test(t)) return "tilluft";
  const d = designation.toUpperCase();
  if (d.startsWith("FD") || d.startsWith("FF") || d.startsWith("F")) return "franluft";
  return "tilluft";
}

function detectRoom(text: string, designation: string): string {
  const cleaned = text
    .replace(designation ? new RegExp(designation.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "ig") : DESIGNATION, " ")
    .replace(DESIGNATION, " ")
    .replace(FLOW, " ")
    .replace(/\b[TF]\d-G\d\b/gi, " ")
    .replace(/\b[TF]\d\b/gi, " ")
    .replace(/\b(tilluft|frånluft|franluft|stam|gren|projekterat|qp|qm)\b/gi, " ")
    .replace(/[;\t|]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const lower = cleaned.toLowerCase();
  for (const word of ROOM_WORDS) {
    const idx = lower.indexOf(word);
    if (idx >= 0) {
      const slice = cleaned.slice(idx).trim();
      if (slice.length >= 2 && slice.length < 40) return slice;
    }
  }
  const parts = text.split(/[;\t|]/).map((p) => p.trim()).filter(Boolean);
  const roomPart = parts.find((p) => p !== designation && !FLOW.test(p) && !/^\d/.test(p) && !/^(tilluft|frånluft|franluft|t\d|f\d)/i.test(p));
  return roomPart && roomPart.length < 40 ? roomPart : cleaned.slice(0, 40);
}

function detectLevel(text: string, kind: "stam" | "gren", designation: string): string {
  if (kind === "gren") {
    const m = text.match(/\b([TF]\d-G\d)\b/i);
    return m ? m[1].toUpperCase() : "";
  }
  const matches = [...text.matchAll(/\b([TF]\d)\b/gi)].map((m) => m[1].toUpperCase());
  const des = designation.toUpperCase();
  return matches.find((token) => token !== des) ?? "";
}

function confidenceOf(row: Omit<ImportRow, "id" | "confidence">): ImportRow["confidence"] {
  let score = 0;
  if (row.designation) score += 2;
  if (row.room) score += 1;
  if (row.qp != null) score += 2;
  if (row.side) score += 1;
  if (score >= 5) return "hog";
  if (score >= 3) return "medel";
  return "lag";
}

function splitDenseLines(text: string): string {
  return text.replace(/[ \t]+(?=(?:TD|FD|TF|FF|ST|SF)[- ]?\d)/gi, "\n");
}

export function parseProtocolText(text: string): ImportRow[] {
  const lines = splitDenseLines(text)
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const rows: ImportRow[] = [];

  for (const line of lines) {
    if (/^(beteckning|rum|system|don|injustering|protokoll|aggregat|adress)/i.test(line) && !FLOW.test(line)) {
      continue;
    }
    const des = line.match(DESIGNATION);
    const flow = line.match(FLOW);
    let qp: number | null = null;
    let sourceUnit: ImportRow["sourceUnit"] = "";
    let sourceFlow: number | null = null;
    if (flow) {
      sourceFlow = parseNum(flow[1]);
      const unit = flow[2].toLowerCase().replace(/\s/g, "");
      if (unit.startsWith("m")) {
        sourceUnit = "m3/h";
        qp = m3hToLs(sourceFlow);
      } else {
        sourceUnit = "l/s";
        qp = sourceFlow;
      }
    } else if (des) {
      const bare = line.match(BARE_FLOW);
      if (bare) {
        sourceFlow = parseNum(bare[1]);
        sourceUnit = "l/s";
        qp = sourceFlow;
      }
    }
    if (!des && qp == null) continue;
    const designation = des ? des[1].replace(/\s+/g, "-").toUpperCase() : "";
    const side = detectSide(line, designation);
    const room = detectRoom(line, des?.[1] ?? "");
    const draft = {
      room,
      designation,
      side,
      stam: detectLevel(line, "stam", designation),
      gren: detectLevel(line, "gren", designation),
      qp: qp != null ? Math.round(qp * 10) / 10 : null,
      sourceUnit,
      sourceFlow,
      raw: line,
      source: "protokoll" as const,
      donType: side === "tilluft" ? "Tilluftsdon" : "Frånluftsdon",
      page: null,
      flowNote: "",
    };
    rows.push({
      id: newId("imp"),
      ...draft,
      confidence: confidenceOf(draft),
      source: "protokoll",
      donType: side === "tilluft" ? "Tilluftsdon" : "Frånluftsdon",
      page: null,
      flowNote: "",
    });
  }
  return rows;
}

export function rowsToCsvPreview(rows: ImportRow[]): string {
  return rows.map((r) => `${r.designation};${r.room};${r.qp ?? ""}`).join("\n");
}
