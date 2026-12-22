"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { emptyProject } from "@/lib/factory";
import type { Project, ProjectSummary } from "@/lib/types";

const BACKUP_KEY = "sterco-injustering-v1";

export function HomeApp() {
  const router = useRouter();
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const theme = localStorage.getItem("sterco-theme");
    if (theme === "dark" || theme === "light") document.documentElement.dataset.theme = theme;
    let cancelled = false;
    fetch("/api/projects", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error("Kunde inte hämta projekt.");
        return (await res.json()) as { projects: ProjectSummary[] };
      })
      .then((data) => {
        if (!cancelled) setProjects(data.projects);
      })
      .catch(() => {
        if (!cancelled) setError("Kunde inte hämta projekt.");
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function createProject() {
    setBusy(true);
    setError("");
    try {
      const project = emptyProject(name.trim() || "Nytt injusteringsprojekt");
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ project }),
      });
      const data = (await res.json()) as { project?: Project; error?: string };
      if (!res.ok || !data.project) throw new Error(data.error || "Kunde inte skapa projekt.");
      router.push(`/projekt/${data.project.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Kunde inte skapa projekt.");
    } finally {
      setBusy(false);
    }
  }

  function downloadBackup() {
    const raw = localStorage.getItem(BACKUP_KEY);
    const blob = new Blob([raw || JSON.stringify({ projects: [] })], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "sterco-injustering-backup.json";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div>
          <p className="brand-kicker">STERCO Ventilation Stockholm AB</p>
          <h1 className="brand-title">Injustering</h1>
        </div>
        <Link className="btn" href="/luftfloden">
          Luftflöden
        </Link>
      </header>
      <main className="wrap stack">
        <section className="card stack">
          <h2>Fältverktyg</h2>
          <p className="muted">
            Proportionalitetsmetoden för FTX, med mätlista, co-pilot och inläsning av ritning eller protokoll.
            Öppna exempelprojektet och prova direkt.
          </p>
        </section>

        <section className="card stack">
          <h2>Nytt projekt</h2>
          <label className="field">
            <span>Projektnamn</span>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="T.ex. Brf Eken – FTX 2" />
          </label>
          <button className="btn btn-primary btn-block" disabled={busy} onClick={() => void createProject()}>
            Skapa projekt
          </button>
        </section>

        {error ? <p className="banner banner-bad">{error}</p> : null}

        <section className="stack">
          <h2>Projekt</h2>
          {projects.map((project) => (
            <Link key={project.id} href={`/projekt/${project.id}`} className="card" style={{ textDecoration: "none", color: "inherit" }}>
              <div className="spread">
                <div>
                  <h3>{project.name}</h3>
                  <p className="muted small">{project.address || "Ingen adress angiven"}</p>
                </div>
                {project.sample ? <span className="badge badge-i">Exempel</span> : null}
              </div>
            </Link>
          ))}
        </section>

        <section className="card stack no-print">
          <h2>Lokal backup</h2>
          <p className="muted small">Senast öppnade projekt sparas också i telefonen, så mätvärden finns kvar om täckningen försvinner.</p>
          <button className="btn" onClick={downloadBackup}>
            Ladda ner lokal backup
          </button>
        </section>
      </main>
    </div>
  );
}
