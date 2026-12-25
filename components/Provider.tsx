"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { aplicarOps } from "@/lib/ops";
import type { Data, Op, Settings } from "@/lib/types";

type Aviso = { texto: string; deshacer?: () => void; malo?: boolean };
type Ctx = {
  data: Data;
  settings: Settings;
  hayIA: boolean;
  /** Aplica cambios al instante y los guarda. Devuelve false si algún dato no es válido. */
  cambiar: (ops: Op[], aviso?: Aviso) => boolean;
  /** Elimina con opción de deshacer; `restaurar` son los cambios que lo devuelven. */
  eliminar: (ops: Op[], restaurar: Op[], texto: string) => void;
  avisar: (a: Aviso) => void;
};
const Contexto = createContext<Ctx | null>(null);
export function useBoda() {
  const c = useContext(Contexto);
  if (!c) throw new Error("useBoda se usa dentro de Provider");
  return c;
}

const CADA = 15_000;

export function Provider(p: { inicial: { version: number; data: Data }; hayIA: boolean; children: ReactNode }) {
  const [data, setData] = useState(p.inicial.data);
  const [aviso, setAviso] = useState<(Aviso & { n: number }) | null>(null);
  const caja = useRef<HTMLDivElement>(null);
  const datos = useRef(p.inicial.data);
  const version = useRef(p.inicial.version);
  const pendientes = useRef(0);
  const serie = useRef(0);
  const desfasado = useRef(false);
  const cola = useRef<Promise<void>>(Promise.resolve());

  const poner = (d: Data) => {
    datos.current = d;
    setData(d);
  };
  const avisar = useCallback((a: Aviso) => setAviso({ ...a, n: Date.now() }), []);

  const refrescar = useCallback(async (forzar = false) => {
    if (pendientes.current) return;
    const antes = serie.current;
    try {
      const r = await fetch(forzar ? "/api/data" : `/api/data?v=${version.current}`, { cache: "no-store" });
      if (r.status === 401) return void window.location.assign("/login");
      if (!r.ok) return;
      const j = (await r.json()) as { version: number; data?: Data };
      // Si alcanzamos a cambiar algo mientras llegaba, esa copia ya quedó vieja.
      if (!j.data || pendientes.current || serie.current !== antes) return;
      version.current = j.version;
      poner(j.data);
    } catch {
      // Sin conexión: se reintenta en la próxima vuelta.
    }
  }, []);

  useEffect(() => {
    const tic = () => document.visibilityState === "visible" && void refrescar();
    const id = setInterval(tic, CADA);
    document.addEventListener("visibilitychange", tic);
    const salir = (e: BeforeUnloadEvent) => pendientes.current && e.preventDefault();
    window.addEventListener("beforeunload", salir);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", tic);
      window.removeEventListener("beforeunload", salir);
    };
  }, [refrescar]);

  useEffect(() => {
    if (!aviso) return;
    // Como popover queda por encima de las hojas de edición abiertas.
    caja.current?.showPopover();
    const id = setTimeout(() => setAviso(null), aviso.deshacer || aviso.malo ? 8000 : 3000);
    const actual = caja.current;
    return () => {
      clearTimeout(id);
      actual?.hidePopover();
    };
  }, [aviso]);

  const cambiar = useCallback(
    (ops: Op[], a?: Aviso) => {
      if (!ops.length) return true;
      try {
        poner(aplicarOps(datos.current, ops as Parameters<typeof aplicarOps>[1]).data);
      } catch (e) {
        const issues = (e as { issues?: { message: string }[] }).issues;
        avisar({ texto: issues?.[0]?.message ?? "Ese dato no es válido.", malo: true });
        return false;
      }
      serie.current++;
      pendientes.current++;
      if (a) avisar(a);
      else setAviso((x) => (x?.malo ? null : x));
      cola.current = cola.current.then(async () => {
        try {
          const r = await fetch("/api/data", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ ops }),
          });
          if (r.status === 401) return void window.location.assign("/login");
          const j = (await r.json()) as { version?: number; error?: string };
          if (!r.ok || j.version === undefined) throw new Error(j.error);
          if (j.version > version.current + 1) desfasado.current = true; // la otra persona también guardó
          version.current = j.version;
        } catch (e) {
          desfasado.current = true;
          const motivo = e instanceof Error && !(e instanceof TypeError || e instanceof SyntaxError) ? e.message : "";
          avisar({ texto: `No se guardó el último cambio. ${motivo || "Revisa tu conexión y vuelve a hacerlo."}`, malo: true });
        } finally {
          pendientes.current--;
          if (!pendientes.current && desfasado.current) {
            desfasado.current = false;
            void refrescar(true);
          }
        }
      });
      return true;
    },
    [avisar, refrescar],
  );

  const eliminar = useCallback(
    (ops: Op[], restaurar: Op[], texto: string) => {
      cambiar(ops, { texto, deshacer: () => cambiar(restaurar, { texto: "Listo, volvió a su lugar." }) });
    },
    [cambiar],
  );

  return (
    <Contexto value={{ data, settings: data.settings[0]!, hayIA: p.hayIA, cambiar, eliminar, avisar }}>
      {p.children}
      <div className="avisos" ref={caja} popover="manual" role="status" aria-live="polite">
        {aviso && (
          <div className={`aviso ${aviso.malo ? "malo" : ""}`}>
            <span>{aviso.texto}</span>
            {aviso.deshacer && (
              <button
                onClick={() => {
                  setAviso(null);
                  aviso.deshacer?.();
                }}
              >
                Deshacer
              </button>
            )}
          </div>
        )}
      </div>
    </Contexto>
  );
}
