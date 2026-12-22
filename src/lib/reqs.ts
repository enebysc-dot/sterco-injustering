import { deviation, kvot, measuredFlow, totals } from "./engine";
import { defaultMatmetod, normalizeProject } from "./normalize";
import type { AirSide, Project } from "./types";

export interface ReqsMethod {
  code: string;
  group: string;
  explanation: string;
}

export const REQS_METHODS: ReqsMethod[] = [
  { code: "ST1", group: "Tilluftsdon", explanation: "Referenstryckmätning vid tilluftsdon (fast mätuttag / K-faktor)" },
  { code: "ST2", group: "Tilluftsdon", explanation: "Tätslutande mätpåse (säckmetod) på tilluftsdon" },
  { code: "ST3", group: "Tilluftsdon", explanation: "Mätstos / flödeshuv på tilluftsdon" },
  { code: "ET1", group: "Frånluftsdon", explanation: "Referenstryckmätning / tryckfallsmätning vid frånluftsdon (K-faktor)" },
  { code: "ET2", group: "Frånluftsdon", explanation: "Mätstos / stosförsedd anemometer på frånluftsdon" },
  { code: "ET3", group: "Frånluftsdon", explanation: "Punktmätning med varmtrådsanemometer på rektangulära frånluftsgaller" },
  { code: "ID1", group: "I kanal", explanation: "Punktvis hastighetsmätning / traversering i kanal (Prandtlrör)" },
  { code: "ID2", group: "I kanal", explanation: "Punktvis hastighetsmätning i kanal (varmtrådsanemometer / utan mätplanskriterier)" },
  { code: "ID3", group: "I kanal", explanation: "Fasta flödesmätdon i kanal (mätspjäll / mätfläns)" },
  { code: "ID4", group: "I kanal", explanation: "Spårgasmätning i kanal" },
  { code: "IN1", group: "Uteluft & Avluft", explanation: "Svepning med anemometer över luftintagsgaller" },
  { code: "IN2", group: "Uteluft & Avluft", explanation: "Punktmätning med varmtrådsanemometer på rektangulärt intagsgaller" },
  { code: "EX1", group: "Uteluft & Avluft", explanation: "Svepning med anemometer över avluftsgaller" },
  { code: "B1", group: "Övriga REQS-koder", explanation: "Punktvis mätning med varmtrådsanemometer på rektangulära galler (T22:1998)" },
];

export const REQS_METHOD_CODES = REQS_METHODS.map((method) => method.code);

export function reqsMethodLabel(code: string): string {
  const method = REQS_METHODS.find((item) => item.code === code);
  return method ? `${method.code} – ${method.explanation}` : code;
}

export function isReqsMethodCode(value: string): boolean {
  return REQS_METHOD_CODES.includes(value);
}

export interface ReqsRow {
  id: string;
  system: string;
  aggregat: string;
  stam: string;
  gren: string;
  rum: string;
  don: string;
  typ: "Tilluft" | "Frånluft";
  matmetod: string;
  projekterat_ls: number;
  uppmatt_ls: number | null;
  kvot_f: number | null;
  avvikelse_pct: number | null;
  donoppning: string;
  kommentar: string;
}

function csvCell(value: string | number | null | undefined): string {
  const text = value == null ? "" : String(value);
  if (/[;"\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

function svNumber(value: number | null, digits: number): string {
  if (value == null || !Number.isFinite(value)) return "";
  return value.toLocaleString("sv-SE", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

export function reqsRows(projectInput: Project): ReqsRow[] {
  const project = normalizeProject(projectInput);
  const aggregat = project.aggregatBeteckning || project.aggregat;
  const rows: ReqsRow[] = [];
  for (const side of ["tilluft", "franluft"] as AirSide[]) {
    const typ = side === "tilluft" ? "Tilluft" : "Frånluft";
    for (const stam of project[side].stammar) {
      for (const gren of stam.grenar) {
        for (const don of gren.don) {
          const qm = measuredFlow(don);
          const f = kvot(don);
          const avvik = deviation(don);
          rows.push({
            id: don.id,
            system: typ,
            aggregat,
            stam: stam.name,
            gren: gren.name,
            rum: don.room,
            don: don.designation,
            typ,
            matmetod: defaultMatmetod(side, don.matmetod),
            projekterat_ls: don.qp,
            uppmatt_ls: qm,
            kvot_f: f,
            avvikelse_pct: avvik == null ? null : avvik * 100,
            donoppning: don.damper,
            kommentar: don.note,
          });
        }
      }
    }
  }
  return rows;
}

export function projectToReqsJson(projectInput: Project): string {
  const project = normalizeProject(projectInput);
  const rows = reqsRows(project);
  const till = totals(project.tilluft);
  const fran = totals(project.franluft);
  return `${JSON.stringify(
    {
      format: "sterco-reqs-v1",
      destination: "funkis.reqs.se",
      objekt: project.name,
      fastighet: project.fastighet,
      adress: project.address,
      aggregat: project.aggregatBeteckning || project.aggregat,
      aggregatnamn: project.aggregat,
      datum: project.date,
      injusterare: project.technician,
      summering: {
        tilluft: { antal: rows.filter((row) => row.typ === "Tilluft").length, projekterat_ls: till.qp, uppmatt_ls: till.qm },
        franluft: { antal: rows.filter((row) => row.typ === "Frånluft").length, projekterat_ls: fran.qp, uppmatt_ls: fran.qm },
      },
      don: rows.map(({ id: _id, ...row }) => row),
    },
    null,
    2,
  )}\n`;
}

export function projectToReqsCsv(projectInput: Project): string {
  const header = [
    "System",
    "Aggregat",
    "Rum",
    "Don",
    "Typ",
    "Mätmetod",
    "Projekterat (l/s)",
    "Uppmätt (l/s)",
    "Avvikelse (%)",
    "Donöppning",
    "Kommentar",
  ].join(";");
  const lines = reqsRows(projectInput).map((row) =>
    [
      row.system,
      row.aggregat,
      row.rum,
      row.don,
      row.typ,
      row.matmetod,
      svNumber(row.projekterat_ls, 1),
      svNumber(row.uppmatt_ls, 1),
      svNumber(row.avvikelse_pct, 1),
      row.donoppning,
      row.kommentar,
    ]
      .map(csvCell)
      .join(";"),
  );
  return `\uFEFF${[header, ...lines].join("\r\n")}\r\n`;
}

export function reqsTableTsv(projectInput: Project): string {
  const header = ["Rum", "Don", "Typ", "Mätmetod", "Projekterat l/s", "Uppmätt l/s"].join("\t");
  const lines = reqsRows(projectInput).map((row) =>
    [row.rum, row.don, row.typ, row.matmetod, svNumber(row.projekterat_ls, 1), svNumber(row.uppmatt_ls, 1)].join("\t"),
  );
  return [header, ...lines].join("\n");
}
