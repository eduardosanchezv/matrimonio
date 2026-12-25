"use client";
import { useEffect, useRef, type FormEvent, type ReactNode } from "react";

/** Panel de edición: sube desde abajo en el teléfono, centrado en el computador. */
export function Hoja(p: {
  titulo: string;
  cerrar: () => void;
  guardar?: () => void;
  textoGuardar?: string;
  eliminar?: () => void;
  bloqueado?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  const enviar = (e: FormEvent) => {
    e.preventDefault();
    p.guardar?.();
  };
  return (
    <dialog ref={ref} className="hoja" onClose={p.cerrar} aria-label={p.titulo}>
      <form onSubmit={enviar}>
        <header>
          <h2>{p.titulo}</h2>
          <button type="button" className="icono" aria-label="Cerrar" onClick={p.cerrar}>
            ✕
          </button>
        </header>
        <div className="cuerpo">{p.children}</div>
        <footer>
          {p.eliminar && (
            <button type="button" className="btn peligro" onClick={p.eliminar}>
              Eliminar
            </button>
          )}
          <span className="empuja" />
          <button type="button" className="btn suave" onClick={p.cerrar}>
            Cancelar
          </button>
          {p.guardar && (
            <button className="btn" disabled={p.bloqueado}>
              {p.textoGuardar ?? "Guardar"}
            </button>
          )}
        </footer>
      </form>
    </dialog>
  );
}

export function Campo(p: { label: string; ayuda?: string; ancho?: boolean; children: ReactNode }) {
  return (
    <label className={`campo ${p.ancho ? "ancho" : ""}`}>
      <span>{p.label}</span>
      {p.children}
      {p.ayuda && <small>{p.ayuda}</small>}
    </label>
  );
}

export function Opciones<T extends string>(p: {
  valor: T;
  cambiar: (v: T) => void;
  opciones: Record<T, string>;
  label?: string;
  className?: string;
}) {
  return (
    <select aria-label={p.label} className={p.className} value={p.valor} onChange={(e) => p.cambiar(e.target.value as T)}>
      {(Object.entries(p.opciones) as [T, string][]).map(([v, n]) => (
        <option key={v} value={v}>
          {n}
        </option>
      ))}
    </select>
  );
}

/** Monto en pesos con separador de miles mientras se escribe. */
export function Monto(p: { valor: number; cambiar: (n: number) => void; label?: string }) {
  return (
    <input
      inputMode="numeric"
      aria-label={p.label}
      placeholder="$0"
      value={p.valor ? `$${p.valor.toLocaleString("es-CL")}` : ""}
      onChange={(e) => p.cambiar(Math.min(1_000_000_000, Number(e.target.value.replace(/\D/g, "")) || 0))}
    />
  );
}

export function Vacio(p: { titulo: string; children: ReactNode }) {
  return (
    <div className="vacio">
      <strong>{p.titulo}</strong>
      <p>{p.children}</p>
    </div>
  );
}

export function descargar(nombre: string, contenido: string, tipo: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([contenido], { type: tipo }));
  a.download = nombre;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
