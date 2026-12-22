"use client";

import { balanceSummary, deviation, indexDon, kvot, measuredFlow, referenceDon, totals } from "@/lib/engine";
import { downloadText, projectToCsv } from "@/lib/export";
import { formatKvot, formatNumber } from "@/lib/format";
import type { Project, SystemSide } from "@/lib/types";
import { ReqsExportPanel } from "./ReqsExportPanel";

function SideTable({ title, system }: { title: string; system: SystemSide }) {
  const t = totals(system);
  return (
    <section className="card stack">
      <h2>{title}</h2>
      <div className="table-wrap">
        <table className="data">
          <thead>
            <tr>
              <th>Don</th><th>Rum</th><th>q_p</th><th>q_m</th><th>Kvot</th><th>Avvikelse</th><th>Donöppning</th><th>Märkning</th>
            </tr>
          </thead>
          <tbody>
            {system.stammar.flatMap((stam) =>
              stam.grenar.flatMap((gren) =>
                gren.don.map((don) => {
                  const idx = indexDon(gren);
                  const ref = referenceDon(gren);
                  return (
                    <tr key={don.id}>
                      <td>{don.designation}<div className="muted small">{stam.name} / {gren.name}</div></td>
                      <td>{don.room}</td>
                      <td>{formatNumber(don.qp, 1)}</td>
                      <td>{formatNumber(measuredFlow(don), 2)}</td>
                      <td>{formatKvot(kvot(don))}</td>
                      <td>{deviation(don) == null ? "–" : `${formatNumber((deviation(don) ?? 0) * 100, 1)} %`}</td>
                      <td>{don.damper}</td>
                      <td>{idx?.id === don.id ? "I " : ""}{ref?.id === don.id ? "R" : ""}</td>
                    </tr>
                  );
                }),
              ),
            )}
          </tbody>
        </table>
      </div>
      <p>Summa q_p {formatNumber(t.qp, 1)} l/s · summa q_m {formatNumber(t.qm, 1)} l/s</p>
      <p className="small">
        Fläkt: {system.fan.frequencyHz ?? "–"} Hz, {system.fan.currentA ?? "–"} A, utsignal {system.fan.signalPct ?? "–"} %,
        varvtal {system.fan.speed ?? "–"} {system.fan.speedUnit}, totalflöde {system.fan.totalFlow ?? "–"} l/s.
        Metod {system.fan.method}. Filter {system.fan.filterDp ?? "–"} Pa. Ute {system.fan.outdoor || "–"}.
      </p>
    </section>
  );
}

export function ProtocolView({ project }: { project: Project }) {
  const balance = balanceSummary(project);
  return (
    <div className="stack">
      <section className="card stack no-print">
        <h2>Injusteringsprotokoll</h2>
        <div className="row">
          <button className="btn btn-primary" onClick={() => window.print()}>Skriv ut / Spara som PDF</button>
          <button
            className="btn"
            onClick={() => downloadText(`${project.name || "injustering"}.csv`, projectToCsv(project), "text/csv;charset=utf-8")}
          >
            Exportera CSV
          </button>
        </div>
        <p className="muted small">CSV använder semikolon och UTF-8 med BOM så filen öppnas rätt i svensk Excel. I utskriftsdialogen väljer du Spara som PDF.</p>
      </section>
      <ReqsExportPanel project={project} />
      <section className="card stack">
        <p className="brand-kicker">STERCO Ventilation Stockholm AB</p>
        <h1>Injusteringsprotokoll</h1>
        <p>{project.name}</p>
        <p className="muted">{project.fastighet ? `${project.fastighet} · ` : ""}{project.address} · {project.client}</p>
        <p>Datum {project.date} · Aggregat {project.aggregat}{project.aggregatBeteckning ? ` (${project.aggregatBeteckning})` : ""}</p>
        <p>Injusterare {project.technician || "–"} · {project.cert || "Ingen behörighet angiven"}</p>
        <p>{balance.label}</p>
        {project.purgeEnabled ? <p>Renblåsningsflöde cirka 10 % är påslaget för roterande VVX. Normalt läckage högst 5 %.</p> : <p>Normalt läckflöde högst cirka 5 %.</p>}
      </section>
      <SideTable title="Tilluft" system={project.tilluft} />
      <SideTable title="Frånluft" system={project.franluft} />
    </div>
  );
}
