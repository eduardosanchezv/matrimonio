"use client";
import { useState, type FormEvent } from "react";

export function FormLogin() {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(false);
  const entrar = async (e: FormEvent) => {
    e.preventDefault();
    setCargando(true);
    setError("");
    try {
      const r = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (r.ok) return void window.location.assign("/");
      setError(((await r.json().catch(() => ({}))) as { error?: string }).error ?? "No se pudo entrar. Prueba de nuevo.");
    } catch {
      setError("Sin conexión. Prueba de nuevo.");
    }
    setCargando(false);
  };
  return (
    <form onSubmit={entrar}>
      <label className="campo">
        <span>Clave compartida</span>
        <input type="password" autoComplete="current-password" autoFocus required value={password} onChange={(e) => setPassword(e.target.value)} />
      </label>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="btn grande" disabled={cargando}>
        {cargando ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}
