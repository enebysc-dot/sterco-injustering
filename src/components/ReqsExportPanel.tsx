"use client";

import { useEffect, useMemo, useState } from "react";
import { downloadText } from "@/lib/export";
import { formatNumber } from "@/lib/format";
import { projectToReqsCsv, projectToReqsJson, reqsRows, reqsTableTsv } from "@/lib/reqs";
import type { Project } from "@/lib/types";

function storageKey(projectId: string) {
  return `sterco-reqs-check-${projectId}`;
}

async function copyText(value: string) {
  try {
    await navigator.clipboard.writeText(value);
    return true;
  } catch {
    return false;
  }
}

export function ReqsExportPanel({ project }: { project: Project }) {
  const rows = useMemo(() => reqsRows(project), [project]);
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [copied, setCopied] = useState("");

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey(project.id));
      setChecked(raw ? (JSON.parse(raw) as Record<string, boolean>) : {});
    } catch {
      setChecked({});
    }
  }, [project.id]);

  function persist(next: Record<string, boolean>) {
    setChecked(next);
    localStorage.setItem(storageKey(project.id), JSON.stringify(next));
  }

  const done = rows.filter((row) => checked[row.id]).length;

  async function copy(label: string, value: string) {
    const ok = await copyText(value);
    setCopied(ok ? `${label} kopierad` : "Kunde inte kopiera");
  }

  return (
    <section className="card stack no-print">
      <h2>Exportera för REQS</h2>
      <p className="muted small">
        Filerna är gjorda för FunkiS/REQS OVK på funkis.reqs.se. JSON kan lämnas till Grok Bot. CSV och snabbvyn är till för kollegor som knappar in värdena själva.
      </p>
      <div className="row">
        <button
          className="btn btn-primary"
          onClick={() => downloadText(`${project.name || "injustering"}-reqs.json`, projectToReqsJson(project), "application/json")}
        >
          Ladda ner REQS-fil (.json)
        </button>
        <button
          className="btn"
          onClick={() => downloadText(`${project.name || "injustering"}-reqs.csv`, projectToReqsCsv(project), "text/csv;charset=utf-8")}
        >
          Ladda ner REQS Excel/CSV (.csv)
        </button>
      </div>

      <div className="spread">
        <h3>REQS-snabbvy</h3>
        <span className="badge badge-i">{done} / {rows.length} inlagda</span>
      </div>
      <button className="btn btn-block" onClick={() => void copy("Hela tabellen", reqsTableTsv(project))}>
        Kopiera hela tabellen (tabb-separerad för inklistring)
      </button>
      {copied ? <p className="banner banner-info">{copied}</p> : null}

      <div className="stack">
        {rows.map((row) => (
          <article key={row.id} className={`review-card ${checked[row.id] ? "reqs-done" : ""}`}>
            <div className="spread">
              <strong>{row.don || "Don"} · {row.rum || "Rum"}</strong>
              <button className="btn" onClick={() => void copy("Raden", [row.rum, row.don, row.typ, row.matmetod, formatNumber(row.projekterat_ls, 1), formatNumber(row.uppmatt_ls, 1)].join("\t"))}>
                Kopiera rad
              </button>
            </div>
            <div className="reqs-grid">
              {[
                ["Rum", row.rum],
                ["Don", row.don],
                ["Typ", row.typ],
                ["Mätmetod", row.matmetod],
                ["Projekterat l/s", formatNumber(row.projekterat_ls, 1)],
                ["Uppmätt l/s", formatNumber(row.uppmatt_ls, 1)],
              ].map(([label, value]) => (
                <button key={label} className="reqs-cell" onClick={() => void copy(label, value)}>
                  <span>{label}</span>
                  <strong>{value || "–"}</strong>
                </button>
              ))}
            </div>
            <label className="check">
              <input
                type="checkbox"
                checked={Boolean(checked[row.id])}
                onChange={(e) => persist({ ...checked, [row.id]: e.target.checked })}
              />
              <span>Inlagd i REQS</span>
            </label>
          </article>
        ))}
      </div>
    </section>
  );
}
