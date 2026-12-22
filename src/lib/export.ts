import { deviation, kvot, measuredFlow, totals } from "./engine";
import { formatNumber } from "./format";
import type { AirSide, Project, SystemSide } from "./types";

function csvCell(value: string | number | null | undefined): string {
  const text = value == null ? "" : String(value);
  if (/[;"\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

function sideRows(project: Project, side: AirSide, system: SystemSide): string[] {
  const label = side === "tilluft" ? "Tilluft" : "Frånluft";
  const lines: string[] = [];
  for (const stam of system.stammar) {
    for (const gren of stam.grenar) {
      for (const don of gren.don) {
        const qm = measuredFlow(don);
        const f = kvot(don);
        const avvik = deviation(don);
        lines.push(
          [
            project.name,
            label,
            stam.name,
            gren.name,
            don.designation,
            don.room,
            don.donType,
            formatNumber(don.qp, 1),
            don.method === "pressure" ? "Δp + k" : "Direkt q_m",
            don.dp == null ? "" : formatNumber(don.dp, 1),
            don.k == null ? "" : formatNumber(don.k, 2),
            qm == null ? "" : formatNumber(qm, 2),
            f == null ? "" : formatNumber(f, 3),
            avvik == null ? "" : formatNumber(avvik * 100, 1),
            don.damper,
            don.isReference ? "R" : "",
            don.note,
          ]
            .map(csvCell)
            .join(";"),
        );
      }
    }
  }
  return lines;
}

export function projectToCsv(project: Project): string {
  const header = [
    "Projekt",
    "System",
    "Stam",
    "Gren",
    "Don",
    "Rum",
    "Dontyp",
    "qp_l/s",
    "Mätmetod",
    "dp_Pa",
    "k-faktor",
    "qm_l/s",
    "kvot_f",
    "avvikelse_%",
    "Donöppning",
    "Referens",
    "Anteckning",
  ].join(";");
  const t = totals(project.tilluft);
  const f = totals(project.franluft);
  const lines = [
    header,
    ...sideRows(project, "tilluft", project.tilluft),
    ...sideRows(project, "franluft", project.franluft),
    "",
    ["Summering", "Tilluft qp", formatNumber(t.qp, 1), "Tilluft qm", formatNumber(t.qm, 1)].map(csvCell).join(";"),
    ["Summering", "Frånluft qp", formatNumber(f.qp, 1), "Frånluft qm", formatNumber(f.qm, 1)].map(csvCell).join(";"),
    ["Fläkt tilluft", project.tilluft.fan.frequencyHz ?? "", "Hz", project.tilluft.fan.currentA ?? "", "A"].map(csvCell).join(";"),
    ["Fläkt frånluft", project.franluft.fan.frequencyHz ?? "", "Hz", project.franluft.fan.currentA ?? "", "A"].map(csvCell).join(";"),
  ];
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}

export function downloadText(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
