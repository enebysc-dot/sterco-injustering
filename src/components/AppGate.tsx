"use client";

import { useEffect, useState } from "react";
import { LoginScreen } from "./LoginScreen";

export function AppGate({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<"loading" | "login" | "locked" | "ready">("loading");

  async function check() {
    const res = await fetch("/api/me", { cache: "no-store" });
    if (res.status === 503) {
      setState("locked");
      return;
    }
    setState(res.ok ? "ready" : "login");
  }

  useEffect(() => {
    void check().catch(() => setState("login"));
  }, []);

  if (state === "loading") return <main className="wrap"><p>Laddar…</p></main>;
  if (state === "locked") return <LoginScreen locked onLoggedIn={() => void check()} />;
  if (state === "login") return <LoginScreen locked={false} onLoggedIn={() => void check()} />;
  return children;
}
