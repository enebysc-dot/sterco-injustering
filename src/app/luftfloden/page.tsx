"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { bostadFlow, searchAirflows } from "@/lib/airflows";
import { formatNumber, parseSvNumber } from "@/lib/format";

export default function LuftflodenPage() {
  const [query, setQuery] = useState("");
  const [area, setArea] = useState("72");
  const rows = useMemo(() => searchAirflows(query), [query]);
  const areaN = parseSvNumber(area) ?? 0;

  return (
    <div className="app-shell">
      <header className="topbar">
        <div>
          <p className="brand-kicker">Hjälpreda</p>
          <h1 className="brand-title">Luftflöden för utrymmen</h1>
        </div>
        <Link className="btn" href="/">
          Projekt
        </Link>
      </header>
      <main className="wrap stack">
        <section className="card stack">
          <p className="muted small">
            Nyckelvärden ur Minimikrav på luftväxling, utgåva 12. Kontrollera alltid gällande handling och fulltext innan värdet används som projekterat flöde.
          </p>
          <label className="field">
            <span>Sök utrymme</span>
            <input className="input" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Sovrum, kök, WC…" />
          </label>
          <label className="field">
            <span>Bostadsyta för 0,35 l/s·m²</span>
            <input className="input" inputMode="decimal" value={area} onChange={(e) => setArea(e.target.value)} />
          </label>
          <p className="num">{formatNumber(bostadFlow(areaN), 1)} l/s</p>
        </section>
        {rows.map((row) => (
          <article key={row.id} className="card">
            <p className="brand-kicker">{row.group}</p>
            <h2>{row.space}</h2>
            <p className="num" style={{ fontSize: 22 }}>{row.value}</p>
            <p className="muted small">{row.note}</p>
            <p className="small">{row.source}</p>
          </article>
        ))}
      </main>
    </div>
  );
}
