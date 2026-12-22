"use client";

import { balanceSummary, designTotal, indexDon, indexGren, indexStam, kvot, outsideGross, referenceDon, totals } from "@/lib/engine";
import { formatFlow, formatKvot, formatNumber } from "@/lib/format";
import type { AirSide, Project } from "@/lib/types";
import { CheckRow, TextField } from "./fields";

export function OverviewView({
  project,
  side,
  onSide,
  onChange,
}: {
  project: Project;
  side: AirSide;
  onSide: (side: AirSide) => void;
  onChange: (project: Project) => void;
}) {
  const balance = balanceSummary(project);
  const system = project[side];
  const t = totals(system);
  const idxStam = indexStam(system);

  return (
    <div className="stack">
      <section className="card stack">
        <div className="tabs">
          <button className="tab" aria-pressed={side === "tilluft"} onClick={() => onSide("tilluft")}>Tilluft</button>
          <button className="tab" aria-pressed={side === "franluft"} onClick={() => onSide("franluft")}>Frånluft</button>
        </div>
        <div className={`banner banner-${balance.tone === "neutral" ? "info" : balance.tone}`}>{balance.label}</div>
        <div className="metric-grid">
          <div className="metric"><p className="label">Tilluft q_p</p><p className="num">{formatNumber(balance.tillQp, 1)}</p></div>
          <div className="metric"><p className="label">Frånluft q_p</p><p className="num">{formatNumber(balance.franQp, 1)}</p></div>
          <div className="metric"><p className="label">Tilluft q_m</p><p className="num">{formatNumber(balance.tillQm, 1)}</p></div>
          <div className="metric"><p className="label">Frånluft q_m</p><p className="num">{formatNumber(balance.franQm, 1)}</p></div>
        </div>
        <CheckRow
          label="Roterande VVX – lägg på cirka 10 % renblåsningsflöde på tilluftens total"
          checked={project.purgeEnabled}
          onChange={(purgeEnabled) => onChange({ ...project, purgeEnabled, rotatingHx: true })}
        />
        <p className="muted small">
          Normalt läckflöde är högst cirka 5 %. Mål för {side === "tilluft" ? "tilluft" : "frånluft"}: {formatFlow(designTotal(project, side))}.
          {project.purgeEnabled ? " Renblåsning ingår i tilluftsmålet." : ""}
        </p>
      </section>

      <section className="card stack">
        <h2>{side === "tilluft" ? "Tilluft" : "Frånluft"}</h2>
        <p className="muted">
          Uppmätt {t.measuredCount} av {t.donCount} don. Summa q_p {formatFlow(t.qp)}. Indexstam: {idxStam?.name ?? "–"}.
        </p>
        {system.stammar.map((stam) => {
          const idxG = indexGren(stam);
          return (
            <div key={stam.id} className="stack">
              <h3>{stam.name} {idxStam?.id === stam.id ? <span className="badge badge-i">Indexstam</span> : null}</h3>
              {stam.grenar.map((gren) => {
                const idx = indexDon(gren);
                const ref = referenceDon(gren);
                return (
                  <div key={gren.id} className="don">
                    <div className="spread">
                      <strong>{gren.name}</strong>
                      {idxG?.id === gren.id ? <span className="badge badge-i">Indexgren</span> : null}
                    </div>
                    {gren.don.map((don) => {
                      const f = kvot(don);
                      return (
                        <div key={don.id} className="spread small">
                          <span>
                            {don.designation} {don.room}{" "}
                            {idx?.id === don.id ? <span className="badge badge-i">I</span> : null}
                            {ref?.id === don.id ? <span className="badge badge-r">R</span> : null}
                          </span>
                          <span>
                            {formatKvot(f)}{" "}
                            {outsideGross(don) ? <span className="badge badge-bad">±20 %</span> : null}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          );
        })}
      </section>

      <section className="card stack">
        <h2>Projektuppgifter</h2>
        <TextField label="Projektnamn" value={project.name} onChange={(name) => onChange({ ...project, name })} />
        <TextField label="Fastighetsbeteckning" value={project.fastighet} onChange={(fastighet) => onChange({ ...project, fastighet })} placeholder="T.ex. Exempel 1:12" />
        <TextField label="Adress" value={project.address} onChange={(address) => onChange({ ...project, address })} />
        <TextField label="Beställare" value={project.client} onChange={(client) => onChange({ ...project, client })} />
        <TextField label="Aggregat" value={project.aggregat} onChange={(aggregat) => onChange({ ...project, aggregat })} />
        <TextField label="Aggregatbeteckning" value={project.aggregatBeteckning} onChange={(aggregatBeteckning) => onChange({ ...project, aggregatBeteckning })} placeholder="T.ex. LB01 eller FTX01" />
        <TextField label="Injusterare" value={project.technician} onChange={(technician) => onChange({ ...project, technician })} />
        <TextField label="Certifikat / behörighet" value={project.cert} onChange={(cert) => onChange({ ...project, cert })} />
        <TextField label="Datum" value={project.date} onChange={(date) => onChange({ ...project, date })} />
        <p className="muted small">Skapad av {project.createdBy || "okänd"} · senast ändrad av {project.updatedBy || "okänd"}</p>
      </section>
    </div>
  );
}
