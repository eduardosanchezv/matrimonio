"use client";
import { useState, type FormEvent } from "react";
import type { Guest } from "@/lib/types";

type Persona = Pick<Guest, "id" | "name" | "status" | "diet">;

export function Confirmar(p: { id: string; gente: Persona[]; song: string; message: string; respondio: boolean; cerrado: boolean; plazo: string }) {
  const [gente, setGente] = useState(p.gente);
  const [song, setSong] = useState(p.song);
  const [message, setMessage] = useState(p.message);
  const [listo, setListo] = useState(p.respondio);
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);
  const poner = (id: string, c: Partial<Persona>) => setGente(gente.map((g) => (g.id === id ? { ...g, ...c } : g)));

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    const falta = gente.find((g) => g.status === "pendiente");
    if (falta) return setError(`Falta indicar si va ${falta.name}.`);
    setEnviando(true);
    setError("");
    try {
      const r = await fetch("/api/rsvp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: p.id, song, message, guests: gente.map(({ id, status, diet }) => ({ id, status, diet: status === "si" ? diet : "" })) }),
      });
      if (!r.ok) throw new Error(((await r.json().catch(() => ({}))) as { error?: string }).error);
      setListo(true);
    } catch (e) {
      setError((e instanceof Error && !(e instanceof TypeError) && e.message) || "No se pudo enviar. Revisa tu conexión e inténtalo de nuevo.");
    }
    setEnviando(false);
  };

  if (listo) {
    const van = gente.filter((g) => g.status === "si").map((g) => g.name);
    return (
      <section className="gracias" role="status">
        <h2>¡Gracias por responder!</h2>
        <p>{van.length ? `Los esperamos: ${van.join(", ")}.` : "Los vamos a extrañar ese día."}</p>
        {!p.cerrado && <button className="enlace" onClick={() => setListo(false)}>Cambiar la respuesta</button>}
      </section>
    );
  }
  if (p.cerrado) return <section><h2>Confirmación</h2><p>El plazo para confirmar ya terminó. Escríbeles directamente a los novios.</p></section>;
  return (
    <form className="confirmar" onSubmit={enviar}>
      <h2>¿Nos acompañan?</h2>
      {p.plazo && <p>Por favor, respondan hasta el {p.plazo}.</p>}
      {gente.map((g) => (
        <fieldset key={g.id}>
          <legend>{g.name}</legend>
          <div className="sino">
            {(["si", "no"] as const).map((v) => (
              <label key={v}>
                <input type="radio" name={`asiste-${g.id}`} checked={g.status === v} onChange={() => poner(g.id, { status: v })} />
                <span>{v === "si" ? "Sí, voy" : "No puedo"}</span>
              </label>
            ))}
          </div>
          {g.status === "si" && <input aria-label={`Alergias o dieta de ${g.name}`} placeholder="¿Alergias o alguna dieta?" maxLength={200} value={g.diet} onChange={(e) => poner(g.id, { diet: e.target.value })} />}
        </fieldset>
      ))}
      <label className="campo"><span>Una canción que no puede faltar</span><input maxLength={200} value={song} onChange={(e) => setSong(e.target.value)} /></label>
      <label className="campo"><span>Un mensaje para los novios</span><textarea rows={3} maxLength={1000} value={message} onChange={(e) => setMessage(e.target.value)} /></label>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="btn grande" disabled={enviando}>{enviando ? "Enviando…" : "Enviar respuesta"}</button>
    </form>
  );
}
