"use client";

import {
  designTotal,
  fanTargetSpeed,
  guideStep1,
  guideStep2,
  guideStep3,
  indexDon,
  kvot,
  measuredFlow,
  totals,
} from "@/lib/engine";
import { formatFlow, formatKvot, formatNumber } from "@/lib/format";
import type { AirSide, Don, Project, WorkflowStep } from "@/lib/types";
import { CheckRow, NumField, TextField } from "./fields";
import { cloneProject } from "./project-utils";

const STEPS: { id: WorkflowStep; label: string }[] = [
  { id: 0, label: "Förberedelse" },
  { id: 1, label: "Steg 1 Don" },
  { id: 2, label: "Steg 2 Gren" },
  { id: 3, label: "Steg 3 Stam" },
  { id: 4, label: "Steg 4 Fläkt" },
];

function LiveDon({
  don,
  title,
  onMeasure,
}: {
  don: Don;
  title: string;
  onMeasure: (patch: Partial<Don>) => void;
}) {
  const qm = measuredFlow(don);
  return (
    <div className="pin stack">
      <div className="spread">
        <strong>{title}</strong>
        <span className="badge badge-i">{don.designation}</span>
      </div>
      <p>{don.room} · q_p {formatFlow(don.qp)} · kvot {formatKvot(kvot(don))}</p>
      {don.method === "pressure" ? (
        <div className="two">
          <NumField label="Δp" suffix="Pa" value={don.dp} onChange={(dp) => onMeasure({ dp })} />
          <NumField label="K-faktor" value={don.k} onChange={(k) => onMeasure({ k })} />
        </div>
      ) : (
        <NumField label="Mät om q_m" suffix="l/s" value={don.qm} onChange={(value) => onMeasure({ qm: value })} />
      )}
      <p className="muted small">Aktuellt q_m {formatFlow(qm)}. Referensvärdet stiger när andra don stryps – mata in det på nytt.</p>
    </div>
  );
}

export function CopilotView({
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
  const step = project.workflowStep;
  const system = project[side];
  const guide = guideStep1(system);
  const step2 = guideStep2(system);
  const step3 = guideStep3(system);
  const fan = system.fan;
  const qNow = fan.totalFlow ?? totals(system).qm;
  const qTarget = designTotal(project, side);
  const n2 = fan.speed != null ? fanTargetSpeed(fan.speed, qNow, qTarget) : null;

  function patchDon(donId: string, patch: Partial<Don>) {
    const next = cloneProject(project);
    for (const stam of next[side].stammar) {
      for (const gren of stam.grenar) {
        const don = gren.don.find((d) => d.id === donId);
        if (don) Object.assign(don, patch);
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
      <div className="tabs">
        {STEPS.map((item) => (
          <button key={item.id} className="tab" aria-pressed={step === item.id} onClick={() => onChange({ ...project, workflowStep: item.id, workflowSide: side })}>
            {item.label}
          </button>
        ))}
      </div>

      {step === 0 ? (
        <section className="card stack">
          <h2>Förberedelse</h2>
          <p className="muted">Aggregatet i drift, rena filter, alla don och spjäll fullt öppna. Gör en första mätning och kontrollera ±20 %.</p>
          <CheckRow label="Aggregatet är i drift" checked={project.prep.unitRunning} onChange={(unitRunning) => onChange({ ...project, prep: { ...project.prep, unitRunning } })} />
          <CheckRow label="Filter är rena" checked={project.prep.cleanFilters} onChange={(cleanFilters) => onChange({ ...project, prep: { ...project.prep, cleanFilters } })} />
          <CheckRow label="Alla don och spjäll är fullt öppna" checked={project.prep.allOpen} onChange={(allOpen) => onChange({ ...project, prep: { ...project.prep, allOpen } })} />
          <CheckRow label="Initial mätning är gjord" checked={project.prep.initialMeasured} onChange={(initialMeasured) => onChange({ ...project, prep: { ...project.prep, initialMeasured } })} />
          <CheckRow label="±20 %-kontroll är gjord" checked={project.prep.toleranceChecked} onChange={(toleranceChecked) => onChange({ ...project, prep: { ...project.prep, toleranceChecked } })} />
          <p className="banner banner-info">Börja i stammen och grenen med lägst kvot. Stam med kvot över 1,2 stryps till högst 1,2. Grenkanalspjäll ska vara öppna när steg 1 börjar.</p>
          <button className="btn btn-primary btn-block" onClick={() => onChange({ ...project, workflowStep: 1 })}>Gå till steg 1</button>
        </section>
      ) : null}

      {step === 1 && guide ? (
        <section className="card stack">
          <h2>Steg 1 – don i gren</h2>
          <p className="banner banner-info">{guide.message}</p>
          <p className="muted">Start: {guide.stam.name} / {guide.gren.name}. Grenspjäll orörda.</p>
          {guide.index ? <LiveDon don={guide.index} title="Indexdon I – lägst kvot, ska stå öppet" onMeasure={(patch) => patchDon(guide.index!.id, patch)} /> : null}
          {guide.reference ? <LiveDon don={guide.reference} title="Referensdon R – ytterst på grenen" onMeasure={(patch) => patchDon(guide.reference!.id, patch)} /> : null}
          {guide.next && guide.targetFlow != null ? (
            <div className="card" style={{ boxShadow: "none" }}>
              <p className="label">Nästa don att strypa</p>
              <h3>{guide.next.designation} · {guide.next.room}</h3>
              <p className="num">{formatFlow(guide.targetFlow)}</p>
              <p>
                {guide.action === "throttle-reference"
                  ? `Målflöde q_mål = f_index × q_p = ${formatKvot(guide.indexKvot)} × ${formatNumber(guide.next.qp, 1)}`
                  : `Målflöde q_mål = f_ref × q_p = ${formatKvot(guide.referenceKvot)} × ${formatNumber(guide.next.qp, 1)}`}
              </p>
              <p className="muted small">Aktuell referenskvot {formatKvot(guide.referenceKvot)}. När referensdonet ändras räknas nästa mål om.</p>
              <NumField
                label="Ny mätning efter strypning"
                suffix="l/s"
                value={guide.next.method === "direct" ? guide.next.qm : measuredFlow(guide.next)}
                onChange={(qm) => patchDon(guide.next!.id, guide.next!.method === "direct" ? { qm } : { note: guide.next!.note })}
              />
              {guide.next.method === "pressure" ? (
                <NumField label="Nytt Δp" suffix="Pa" value={guide.next.dp} onChange={(dp) => patchDon(guide.next!.id, { dp })} />
              ) : null}
            </div>
          ) : null}
          {guide.action === "done" ? <p className="banner banner-ok">Grenen är inom proportion. Kontrollera indexdonet och gå till nästa gren.</p> : null}
        </section>
      ) : null}

      {step === 2 ? (
        <section className="card stack">
          <h2>Steg 2 – gren mot gren</h2>
          <div className="tabs">
            <button className="tab" aria-pressed={project.step2Mode === "2:1"} onClick={() => onChange({ ...project, step2Mode: "2:1" })}>2:1 med grenspjäll</button>
            <button className="tab" aria-pressed={project.step2Mode === "2:2"} onClick={() => onChange({ ...project, step2Mode: "2:2" })}>2:2 utan grenspjäll</button>
          </div>
          <p className="banner banner-info">{step2.message}</p>
          {project.step2Mode === "2:2" ? (
            <p className="muted">Utan grenspjäll: högst cirka 6 don per gren. Ställ referensdonet på nästa gren något lägre än referensgrenens kvot och justera övriga don mot det. Kraftig strypning i donen kan ge ljud – montera grenspjäll vid stor obalans.</p>
          ) : (
            <p className="muted">Lås donen. Stamspjäll fullt öppna. Mät referensdonet på varje gren.</p>
          )}
          {step2.rows.map((row) => (
            <div key={row.gren.id} className="don">
              <div className="spread">
                <strong>{row.gren.name}</strong>
                <span className="row">
                  {row.isIndex ? <span className="badge badge-i">Indexgren</span> : null}
                  {row.isReferenceBranch ? <span className="badge badge-r">Referensgren</span> : null}
                </span>
              </div>
              <p>Referensdon {row.reference?.designation ?? "–"} · kvot {formatKvot(row.kvot)}</p>
              {row.reference ? (
                <NumField
                  label="Referensdon q_m"
                  suffix="l/s"
                  value={row.reference.method === "direct" ? row.reference.qm : measuredFlow(row.reference)}
                  onChange={(qm) => patchDon(row.reference!.id, { qm, method: "direct" })}
                />
              ) : null}
              <TextField
                label="Grenspjäll"
                value={row.gren.damper}
                onChange={(damper) => {
                  const next = cloneProject(project);
                  for (const stam of next[side].stammar) {
                    const gren = stam.grenar.find((g) => g.id === row.gren.id);
                    if (gren) gren.damper = damper;
                  }
                  onChange(next);
                }}
              />
              {step2.next?.gren.id === row.gren.id && row.targetFlow != null ? (
                <p className="banner banner-warn">Mål för referensdonet: {formatFlow(row.targetFlow)}</p>
              ) : null}
            </div>
          ))}
        </section>
      ) : null}

      {step === 3 ? (
        <section className="card stack">
          <h2>Steg 3 – stam mot stam</h2>
          <p className="banner banner-info">{step3.message}</p>
          {step3.rows.map((row) => (
            <div key={row.stam.id} className="don">
              <div className="spread">
                <strong>{row.stam.name}</strong>
                {row.isIndex ? <span className="badge badge-i">Indexstam</span> : null}
              </div>
              <p>Kvot {formatKvot(row.kvot)}. {row.targetHint}</p>
              <TextField
                label="Stamspjäll"
                value={row.stam.damper}
                onChange={(damper) => {
                  const next = cloneProject(project);
                  const stam = next[side].stammar.find((s) => s.id === row.stam.id);
                  if (stam) stam.damper = damper;
                  onChange(next);
                }}
              />
            </div>
          ))}
        </section>
      ) : null}

      {step === 4 ? (
        <section className="card stack">
          <h2>Steg 4 – totalflöde och fläkt</h2>
          <p className="muted">Mät totalflöde enligt SS-EN 16211:2015. Saknas raksträckor används spårgas. Alternativt summa stamflöden plus läckflöde, normalt högst cirka 5 %.</p>
          <div className="metric-grid">
            <div className="metric"><p className="label">q nu</p><p className="num">{formatNumber(qNow, 1)}</p></div>
            <div className="metric"><p className="label">q mål</p><p className="num">{formatNumber(qTarget, 1)}</p></div>
          </div>
          <NumField
            label="Nuvarande varvtal eller frekvens"
            value={fan.speed}
            onChange={(speed) => {
              const next = cloneProject(project);
              next[side].fan.speed = speed;
              onChange(next);
            }}
          />
          <p className="num">{n2 == null ? "–" : formatNumber(n2, 1)}</p>
          <p className="muted small">n₂ = n₁ · (q_mål / q_nu)</p>
          <NumField label="Frekvens" suffix="Hz" value={fan.frequencyHz} onChange={(frequencyHz) => { const next = cloneProject(project); next[side].fan.frequencyHz = frequencyHz; onChange(next); }} />
          <NumField label="Ström" suffix="A" value={fan.currentA} onChange={(currentA) => { const next = cloneProject(project); next[side].fan.currentA = currentA; onChange(next); }} />
          <NumField label="Utsignal" suffix="%" value={fan.signalPct} onChange={(signalPct) => { const next = cloneProject(project); next[side].fan.signalPct = signalPct; onChange(next); }} />
          <NumField label="Totalflöde" suffix="l/s" value={fan.totalFlow} onChange={(totalFlow) => { const next = cloneProject(project); next[side].fan.totalFlow = totalFlow; onChange(next); }} />
          <NumField label="Filtertryckfall" suffix="Pa" value={fan.filterDp} onChange={(filterDp) => { const next = cloneProject(project); next[side].fan.filterDp = filterDp; onChange(next); }} />
          <TextField label="Uteklimat" value={fan.outdoor} onChange={(outdoor) => { const next = cloneProject(project); next[side].fan.outdoor = outdoor; onChange(next); }} />
          <h3>Slutmätning</h3>
          <CheckRow label="Alla don är slutmätta" checked={project.finalCheck.allMeasured} onChange={(allMeasured) => onChange({ ...project, finalCheck: { ...project.finalCheck, allMeasured } })} />
          <CheckRow label="Indexdon står fullt öppna" checked={project.finalCheck.indexOpen} onChange={(indexOpen) => onChange({ ...project, finalCheck: { ...project.finalCheck, indexOpen } })} />
          <CheckRow label="Spjäll är låsta och märkta" checked={project.finalCheck.dampersLocked} onChange={(dampersLocked) => onChange({ ...project, finalCheck: { ...project.finalCheck, dampersLocked } })} />
          <CheckRow label="Fläktdata är dokumenterade" checked={project.finalCheck.fanLogged} onChange={(fanLogged) => onChange({ ...project, finalCheck: { ...project.finalCheck, fanLogged } })} />
          <CheckRow label="Tilluft och frånluft är i balans" checked={project.finalCheck.balanceOk} onChange={(balanceOk) => onChange({ ...project, finalCheck: { ...project.finalCheck, balanceOk } })} />
          <p className="muted small">Om totalen understiger projekterat: ställ in så representativa don, bland annat det längst bort, får kvot 1,0. Indexdon på aktuell gren: {indexDon(system.stammar[0]?.grenar[0] ?? { id: "", name: "", hasDamper: true, damper: "", locked: false, don: [] })?.designation ?? "–"}.</p>
        </section>
      ) : null}
    </div>
  );
}
