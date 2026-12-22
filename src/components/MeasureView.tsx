"use client";

import { emptyDon, emptyGren, emptyStam } from "@/lib/factory";
import { donBalanceTone, indexDon, kvot, measuredFlow, outsideGross, referenceDon } from "@/lib/engine";
import { formatFlow, formatKvot, formatNumber } from "@/lib/format";
import type { AirSide, Don, Project } from "@/lib/types";
import { NumField, TextField } from "./fields";
import { cloneProject, setReference } from "./project-utils";

export function MeasureView({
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
  function patchDon(donId: string, patch: Partial<Don>) {
    const next = cloneProject(project);
    for (const stam of next[side].stammar) {
      for (const gren of stam.grenar) {
        const don = gren.don.find((d) => d.id === donId);
        if (!don) continue;
        Object.assign(don, patch);
        const qm = measuredFlow(don);
        don.status = qm == null ? "omatt" : don.status === "last" ? "last" : "matt";
      }
    }
    onChange(next);
  }

  return (
    <div className="stack">
      <div className="tabs">
        <button className="tab" aria-pressed={side === "tilluft"} onClick={() => onSide("tilluft")}>Tilluft</button>
        <button className="tab" aria-pressed={side === "franluft"} onClick={() => onSide("franluft")}>Frånluft</button>
      </div>
      {project[side].stammar.map((stam) => (
        <section key={stam.id} className="card stack">
          <div className="spread">
            <h2>{stam.name}</h2>
            <button
              className="btn"
              onClick={() => {
                const next = cloneProject(project);
                const target = next[side].stammar.find((s) => s.id === stam.id);
                target?.grenar.push(emptyGren(`Gren ${target.grenar.length + 1}`));
                onChange(next);
              }}
            >
              Ny gren
            </button>
          </div>
          <TextField
            label="Stamspjäll"
            value={stam.damper}
            onChange={(damper) => {
              const next = cloneProject(project);
              const target = next[side].stammar.find((s) => s.id === stam.id);
              if (target) target.damper = damper;
              onChange(next);
            }}
          />
          {stam.grenar.map((gren) => {
            const idx = indexDon(gren);
            const ref = referenceDon(gren);
            const refF = ref ? kvot(ref) : null;
            return (
              <div key={gren.id} className="stack">
                <div className="spread">
                  <h3>{gren.name}</h3>
                  <button
                    className="btn"
                    onClick={() => {
                      const next = cloneProject(project);
                      for (const s of next[side].stammar) {
                        const g = s.grenar.find((item) => item.id === gren.id);
                        if (g) g.don.push(emptyDon({ designation: `D-${g.don.length + 1}`, isReference: g.don.length === 0 }));
                      }
                      onChange(next);
                    }}
                  >
                    Nytt don
                  </button>
                </div>
                <label className="check">
                  <input
                    type="checkbox"
                    checked={gren.hasDamper}
                    onChange={(e) => {
                      const next = cloneProject(project);
                      for (const s of next[side].stammar) {
                        const g = s.grenar.find((item) => item.id === gren.id);
                        if (g) g.hasDamper = e.target.checked;
                      }
                      onChange(next);
                    }}
                  />
                  <span>Grenspjäll finns</span>
                </label>
                {gren.don.map((don) => {
                  const qm = measuredFlow(don);
                  const f = kvot(don);
                  const tone = donBalanceTone(don, refF);
                  return (
                    <article key={don.id} className={`don ${tone === "gross" || outsideGross(don) ? "don-gross" : tone === "ok" ? "don-ok" : tone === "near" ? "don-near" : ""}`}>
                      <div className="spread">
                        <strong>{don.designation || "Don"} · {don.room || "Rum"}</strong>
                        <span className="row">
                          {idx?.id === don.id ? <span className="badge badge-i">Index I</span> : null}
                          {ref?.id === don.id ? <span className="badge badge-r">Referens R</span> : null}
                        </span>
                      </div>
                      <div className="two">
                        <TextField label="Rum" value={don.room} onChange={(room) => patchDon(don.id, { room })} />
                        <TextField label="Beteckning" value={don.designation} onChange={(designation) => patchDon(don.id, { designation })} />
                      </div>
                      <div className="two">
                        <TextField label="Dontyp" value={don.donType} onChange={(donType) => patchDon(don.id, { donType })} />
                        <NumField label="Projekterat q_p" suffix="l/s" value={don.qp} onChange={(qp) => patchDon(don.id, { qp: qp ?? 0 })} />
                      </div>
                      <div className="tabs">
                        <button className="tab" aria-pressed={don.method === "direct"} onClick={() => patchDon(don.id, { method: "direct" })}>Direkt q_m</button>
                        <button className="tab" aria-pressed={don.method === "pressure"} onClick={() => patchDon(don.id, { method: "pressure" })}>Δp + k-faktor</button>
                      </div>
                      {don.method === "direct" ? (
                        <NumField label="Uppmätt q_m" suffix="l/s" value={don.qm} onChange={(qmValue) => patchDon(don.id, { qm: qmValue })} />
                      ) : (
                        <div className="two">
                          <NumField label="Tryckfall Δp" suffix="Pa" value={don.dp} onChange={(dp) => patchDon(don.id, { dp })} />
                          <NumField label="K-faktor" value={don.k} onChange={(k) => patchDon(don.id, { k })} />
                        </div>
                      )}
                      <div className="metric-grid">
                        <div className="metric"><p className="label">q_m</p><p className="num">{formatNumber(qm, 2)}</p></div>
                        <div className="metric"><p className="label">Kvot f</p><p className="num">{formatKvot(f)}</p></div>
                      </div>
                      {don.method === "pressure" ? <p className="muted small">q_m = k · √Δp räknas ut direkt. {formatFlow(qm)}</p> : null}
                      <TextField
                        label="Donöppning / inställning"
                        placeholder="t.ex. 8 mm / läge 3"
                        value={don.damper}
                        onChange={(damper) => patchDon(don.id, { damper })}
                      />
                      <TextField label="Anteckning" value={don.note} onChange={(note) => patchDon(don.id, { note })} />
                      <div className="row">
                        <button className="btn" onClick={() => onChange(setReference(project, side, gren.id, don.id))}>Sätt som referensdon</button>
                        <button
                          className="btn"
                          onClick={() => {
                            const next = cloneProject(project);
                            for (const s of next[side].stammar) {
                              for (const g of s.grenar) g.don = g.don.filter((d) => d.id !== don.id);
                            }
                            onChange(next);
                          }}
                        >
                          Ta bort
                        </button>
                      </div>
                      {idx?.id === don.id ? <p className="banner banner-info">Indexdon – lämna donöppningen 100 % öppen när injusteringen är klar.</p> : null}
                    </article>
                  );
                })}
              </div>
            );
          })}
        </section>
      ))}
      <button
        className="btn btn-block"
        onClick={() => {
          const next = cloneProject(project);
          next[side].stammar.push(emptyStam(`Stam ${next[side].stammar.length + 1}`));
          onChange(next);
        }}
      >
        Ny stam
      </button>
    </div>
  );
}
