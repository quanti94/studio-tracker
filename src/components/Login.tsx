"use client";

import { FormEvent, useState } from "react";

export default function Login() {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Nie udało się zalogować.");
      window.location.reload();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Nie udało się zalogować.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="login-page">
      <form className="login-card" onSubmit={submit}>
        <div className="brand"><span className="brand-dot" />Studio Tracker</div>
        <p className="muted">Prywatny rejestr zmian i zarobków</p>
        <label className="field-label" htmlFor="password">Hasło dostępu</label>
        <input
          id="password"
          autoComplete="current-password"
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          placeholder="Wpisz hasło"
          required
        />
        {error && <p className="form-error">{error}</p>}
        <button className="button primary login-button" disabled={busy} type="submit">
          {busy ? "Logowanie…" : "Zaloguj się"}
        </button>
        <p className="login-help">Hasło ustawia się lokalnie w pliku <code>.env.local</code>.</p>
      </form>
    </main>
  );
}
