"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { emptyProject } from "@/lib/factory";
import type { Project, ProjectSummary } from "@/lib/types";
import { useViewer, ViewerBadge } from "./ViewerBadge";

const BACKUP_KEY = "sterco-injustering-v1";

function localProjects(): Project[] {
  const found: Project[] = [];
  const raw = localStorage.getItem(BACKUP_KEY);
  if (raw) {
    try {
      const backup = JSON.parse(raw) as { project?: Project };
      if (backup.project?.id) found.push(backup.project);
    } catch {
      // Ignore broken local backup.
    }
  }
  return found;
}

export function HomeApp() {
  const router = useRouter();
  const viewer = useViewer();
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [localCount, setLocalCount] = useState(0);
  const [importStatus, setImportStatus] = useState("");

  async function refresh() {
    const res = await fetch("/api/projects", { cache: "no-store" });
    if (!res.ok) throw new Error("Kunde inte hämta projekt.");
    const data = (await res.json()) as { projects: ProjectSummary[] };
    setProjects(data.projects);
  }

  useEffect(() => {
    const theme = localStorage.getItem("sterco-theme");
    if (theme === "dark" || theme === "light") document.documentElement.dataset.theme = theme;
    setLocalCount(localProjects().length);
    let cancelled = false;
    refresh().catch(() => {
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
      setName("");
      router.push(`/projekt/${data.project.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Kunde inte skapa projekt.");
    } finally {
      setBusy(false);
    }
  }

  async function importLocal() {
    setImportStatus("Importerar lokala projekt…");
    try {
      const res = await fetch("/api/projects/import", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ projects: localProjects() }),
      });
      const data = (await res.json()) as { imported?: number; error?: string };
      if (!res.ok) throw new Error(data.error || "Kunde inte importera.");
      setImportStatus(`${data.imported ?? 0} lokala projekt importerades till teamets lista.`);
      setLocalCount(0);
      await refresh();
    } catch (err) {
      setImportStatus(err instanceof Error ? err.message : "Kunde inte importera.");
    }
  }

  async function deleteProject(id: string, name: string) {
    if (!viewer?.admin) return;
    if (!window.confirm(`Ta bort projektet ${name}?`)) return;
    const res = await fetch(`/api/projects/${id}`, { method: "DELETE" });
    if (res.status === 403) {
      setError("Endast admin kan ta bort projekt.");
      return;
    }
    if (!res.ok) {
      setError("Kunde inte ta bort projektet.");
      return;
    }
    await refresh();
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
        <div className="row">
          <ViewerBadge viewer={viewer} />
          <Link className="btn" href="/luftfloden">
            Luftflöden
          </Link>
        </div>
      </header>
      <main className="wrap stack">
        <section className="card stack">
          <h2>Fältverktyg</h2>
          <p className="muted">
            Proportionalitetsmetoden för FTX, med mätlista, co-pilot och inläsning av ritning eller protokoll.
            Projekten sparas gemensamt för teamet.
          </p>
        </section>

        {localCount ? (
          <section className="card stack">
            <h2>Lokala projekt hittades</h2>
            <p className="muted small">Den här webbläsaren har äldre lokala projekt. Importera dem så de blir gemensamma för teamet.</p>
            <button className="btn btn-primary btn-block" onClick={() => void importLocal()}>
              Importera lokala projekt
            </button>
            {importStatus ? <p className="banner banner-info">{importStatus}</p> : null}
          </section>
        ) : null}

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
            <article key={project.id} className="card stack">
              <Link href={`/projekt/${project.id}`} style={{ textDecoration: "none", color: "inherit" }}>
                <div className="spread">
                  <div>
                    <h3>{project.name}</h3>
                    <p className="muted small">{project.address || "Ingen adress angiven"}</p>
                    <p className="muted small">Senast ändrad av {project.updatedBy || "okänd"} · {project.updatedAt.slice(0, 16).replace("T", " ")}</p>
                  </div>
                  {project.sample ? <span className="badge badge-i">Exempel</span> : null}
                </div>
              </Link>
              {viewer?.admin ? (
                <button className="btn" onClick={() => void deleteProject(project.id, project.name)}>Ta bort projekt</button>
              ) : (
                <p className="muted small">Endast admin kan ta bort projekt</p>
              )}
            </article>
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
