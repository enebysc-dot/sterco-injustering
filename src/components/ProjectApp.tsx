"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { normalizeProject } from "@/lib/normalize";
import type { AirSide, Project } from "@/lib/types";
import { CopilotView } from "./CopilotView";
import { MeasureView } from "./MeasureView";
import { OverviewView } from "./OverviewView";
import { ProtocolView } from "./ProtocolView";
import { ScannerView } from "./ScannerView";
import { useViewer, ViewerBadge } from "./ViewerBadge";

type View = "oversikt" | "matlista" | "copilot" | "skanna" | "protokoll";

const BACKUP_KEY = "sterco-injustering-v1";

export function ProjectApp({ projectId, view }: { projectId: string; view: View }) {
  const [project, setProject] = useState<Project | null>(null);
  const [side, setSide] = useState<AirSide>("tilluft");
  const [status, setStatus] = useState("Laddar…");
  const [error, setError] = useState("");
  const timer = useRef<number | null>(null);
  const viewer = useViewer();

  useEffect(() => {
    const theme = localStorage.getItem("sterco-theme");
    if (theme === "dark" || theme === "light") document.documentElement.dataset.theme = theme;
    let cancelled = false;
    async function load() {
      try {
        const res = await fetch(`/api/projects/${projectId}`, { cache: "no-store" });
        if (res.ok) {
          const data = (await res.json()) as { project: Project };
          if (!cancelled) {
            setProject(normalizeProject(data.project));
            setSide(data.project.workflowSide || "tilluft");
            setStatus("Sparad");
          }
          return;
        }
        const raw = localStorage.getItem(BACKUP_KEY);
        if (raw) {
          const backup = JSON.parse(raw) as { project?: Project };
          if (backup.project?.id === projectId && !cancelled) {
            setProject(normalizeProject(backup.project));
            setStatus("Visar lokal backup");
            return;
          }
        }
        if (!cancelled) setError("Projektet kunde inte öppnas.");
      } catch {
        if (!cancelled) setError("Projektet kunde inte öppnas.");
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [projectId]);

  function persist(next: Project) {
    setProject(next);
    localStorage.setItem(BACKUP_KEY, JSON.stringify({ project: next, savedAt: new Date().toISOString() }));
    setStatus("Sparar…");
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      void fetch(`/api/projects/${next.id}`, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ project: next }),
      }).then((res) => setStatus(res.ok ? "Sparad" : "Sparad lokalt"))
        .catch(() => setStatus("Sparad lokalt"));
    }, 450);
  }

  if (error) {
    return (
      <main className="wrap">
        <p className="banner banner-bad">{error}</p>
        <Link className="btn" href="/">Till projekt</Link>
      </main>
    );
  }
  if (!project) return <main className="wrap"><p>Laddar projekt…</p></main>;

  const base = `/projekt/${project.id}`;
  const nav: { href: string; id: View; label: string }[] = [
    { href: base, id: "oversikt", label: "Översikt" },
    { href: `${base}/matlista`, id: "matlista", label: "Mätning" },
    { href: `${base}/copilot`, id: "copilot", label: "Pilot" },
    { href: `${base}/skanna`, id: "skanna", label: "Skanna" },
    { href: `${base}/protokoll`, id: "protokoll", label: "Protokoll" },
  ];

  return (
    <div className="app-shell">
      <header className="topbar">
        <div>
          <p className="brand-kicker">STERCO Ventilation Stockholm AB</p>
          <h1 className="brand-title">{project.name}</h1>
        </div>
        <div className="row no-print">
          <ViewerBadge viewer={viewer} />
          <span className="small muted">{status}</span>
          <button
            className="btn"
            onClick={() => {
              const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
              document.documentElement.dataset.theme = next;
              localStorage.setItem("sterco-theme", next);
            }}
          >
            Ljus/mörk
          </button>
          <Link className="btn" href="/">Projekt</Link>
        </div>
      </header>
      <nav className="bottom-nav no-print">
        {nav.map((item) => (
          <Link key={item.id} href={item.href} className={view === item.id ? "active" : ""}>
            {item.label}
          </Link>
        ))}
      </nav>
      <main className="wrap">
        {view === "oversikt" ? <OverviewView project={project} side={side} onSide={setSide} onChange={persist} /> : null}
        {view === "matlista" ? <MeasureView project={project} side={side} onSide={setSide} onChange={persist} /> : null}
        {view === "copilot" ? <CopilotView project={project} side={side} onSide={setSide} onChange={persist} /> : null}
        {view === "skanna" ? <ScannerView project={project} onChange={persist} /> : null}
        {view === "protokoll" ? <ProtocolView project={project} /> : null}
      </main>
    </div>
  );
}
