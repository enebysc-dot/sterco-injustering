"use client";

import { useEffect, useState } from "react";

export interface ViewerInfo {
  name: string;
  email: string;
  admin: boolean;
  simulated: boolean;
}

export function useViewer() {
  const [viewer, setViewer] = useState<ViewerInfo | null>(null);
  useEffect(() => {
    let cancelled = false;
    fetch("/api/me", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) return null;
        return (await res.json()) as ViewerInfo;
      })
      .then((data) => {
        if (!cancelled) setViewer(data);
      })
      .catch(() => {
        if (!cancelled) setViewer(null);
      });
    return () => {
      cancelled = true;
    };
  }, []);
  return viewer;
}

export function ViewerBadge({ viewer }: { viewer: ViewerInfo | null }) {
  if (!viewer) return null;
  return (
    <div className="viewer-badge">
      <span className="row" style={{ justifyContent: "flex-end" }}>
        <span className="small">{viewer.name}</span>
        {viewer.admin ? <span className="badge badge-i">Admin</span> : null}
      </span>
      <button
        className="btn"
        onClick={() => {
          void fetch("/api/logout", { method: "POST" }).then(() => window.location.reload());
        }}
      >
        Logga ut
      </button>
    </div>
  );
}
