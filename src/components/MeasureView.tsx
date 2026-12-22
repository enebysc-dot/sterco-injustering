"use client";

import { useState } from "react";
import { emptyDon, emptyGren, emptyStam } from "@/lib/factory";
import { donBalanceTone, indexDon, kvot, measuredFlow, outsideGross, referenceDon } from "@/lib/engine";
import { formatFlow, formatKvot, formatNumber } from "@/lib/format";
import { defaultMatmetod } from "@/lib/normalize";
import { isReqsMethodCode, REQS_METHODS, reqsMethodLabel } from "@/lib/reqs";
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
  const [bulkMethod, setBulkMethod] = useState(side === "tilluft" ? "ST1" : "ET2");
  const [bulkCustom, setBulkCustom] = useState("");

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
        <button className="tab" aria-pressed={side === "tilluft"} onClick={() => { onSide("tilluft"); setBulkMethod("ST1"); }}>Tilluft</button>
        <button className="tab" aria-pressed={side === "franluft"} onClick={() => { onSide("franluft"); setBulkMethod("ET2"); }}>Frånluft</button>
      </div>
      <section className="card stack">
        <h2>Mätmetod för {side === "tilluft" ? "tilluft" : "frånluft"}</h2>
        <p className="muted small">Tom mätmetod blir {side === "tilluft" ? "ST1" : "ET2"} vid REQS-export. Koderna följer SS-EN 16211 / FunkiS REQS.</p>
        <div className="two">
          <label className="field">
            <span>Sätt mätmetod på alla {side === "tilluft" ? "tilluftsdon" : "frånluftsdon"}</span>
            <select className="select" value={bulkMethod} onChange={(e) => setBulkMethod(e.target.value)} title={reqsMethodLabel(bulkMethod)}>
              {Array.from(new Set(REQS_METHODS.map((method) => method.group))).map((group) => (
                <optgroup key={group} label={group}>
                  {REQS_METHODS.filter((method) => method.group === group).map((method) => (
                    <option key={method.code} value={method.code} title={method.explanation}>
                      {method.code} – {method.explanation}
                    </option>
                  ))}
                </optgroup>
              ))}
              <option value="custom">Egen text / egen kod</option>
            </select>
          </label>
          {bulkMethod === "custom" ? <TextField label="Egen mätmetod" value={bulkCustom} onChange={setBulkCustom} placeholder="T.ex. ST1 kompletterad" /> : null}
        </div>
        {bulkMethod !== "custom" ? <p className="muted small">{reqsMethodLabel(bulkMethod)}</p> : null}
        <div className="row">
          <button className="btn" onClick={() => setBulkMethod("ST1")}>Snabbval ST1</button>
          <button className="btn" onClick={() => setBulkMethod("ET2")}>Snabbval ET2</button>
        </div>
        <button
          className="btn"
          onClick={() => {
            const value = bulkMethod === "custom" ? bulkCustom.trim() : bulkMethod;
            if (!value) return;
            const next = cloneProject(project);
            for (const stam of next[side].stammar) {
              for (const gren of stam.grenar) {
                for (const don of gren.don) don.matmetod = value;
              }
            }
            onChange(next);
          }}
        >
          Tillämpa mätmetod på {side === "tilluft" ? "tilluft" : "frånluft"}
        </button>
      </section>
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
                      <label className="field">
                        <span>Mätmetod</span>
                        <select
                          className="select"
                          value={!don.matmetod || isReqsMethodCode(don.matmetod) ? don.matmetod || defaultMatmetod(side, "") : "custom"}
                          title={reqsMethodLabel(don.matmetod || defaultMatmetod(side, ""))}
                          onChange={(e) => patchDon(don.id, { matmetod: e.target.value === "custom" ? "Egen metod" : e.target.value })}
                        >
                          {Array.from(new Set(REQS_METHODS.map((method) => method.group))).map((group) => (
                            <optgroup key={group} label={group}>
                              {REQS_METHODS.filter((method) => method.group === group).map((method) => (
                                <option key={method.code} value={method.code} title={method.explanation}>
                                  {method.code} – {method.explanation}
                                </option>
                              ))}
                            </optgroup>
                          ))}
                          <option value="custom">Egen text / egen kod</option>
                        </select>
                      </label>
                      <p className="muted small">{reqsMethodLabel(don.matmetod || defaultMatmetod(side, ""))}</p>
                      {don.matmetod && !isReqsMethodCode(don.matmetod) ? (
                        <TextField label="Egen mätmetod" value={don.matmetod} onChange={(matmetod) => patchDon(don.id, { matmetod })} />
                      ) : null}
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
