"use client";

import { useState } from "react";

export function LoginScreen({ locked, onLoggedIn }: { locked: boolean; onLoggedIn: () => void }) {
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name, password }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Kunde inte logga in.");
      onLoggedIn();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Kunde inte logga in.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="wrap">
      <section className="card stack login-card">
        <p className="brand-kicker">STERCO Ventilation Stockholm AB</p>
        <h1>Logga in – STERCO Injustering</h1>
        {locked ? (
          <p className="banner banner-warn">Appen är låst tills lösenorden är konfigurerade.</p>
        ) : (
          <>
            <label className="field">
              <span>Namn</span>
              <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="T.ex. Johan" autoComplete="name" />
            </label>
            <label className="field">
              <span>Lösenord</span>
              <input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
            </label>
            {error ? <p className="banner banner-bad">{error}</p> : null}
            <button className="btn btn-primary btn-block" disabled={busy} onClick={() => void submit()}>
              Logga in
            </button>
          </>
        )}
      </section>
    </main>
  );
}
