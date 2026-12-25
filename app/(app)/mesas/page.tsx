"use client";
import Link from "next/link";
import { useState } from "react";
import { useBoda } from "@/components/Provider";
import { Campo, Hoja, Vacio } from "@/components/ui";
import type { Guest, Mesa, Op } from "@/lib/types";
import { ocupantes, plural, uid } from "@/lib/util";

type Sugerencia = { ops: Op[]; sinLugar: number; explicacion: string };
const natural = (a: Mesa, b: Mesa) => a.name.localeCompare(b.name, "es", { numeric: true });

export default function Mesas() {
  const { data, hayIA, cambiar, eliminar, avisar } = useBoda();
  const [elegidos, setElegidos] = useState<string[]>([]);
  const [edita, setEdita] = useState<(Mesa & { cantidad: number }) | null>(null);
  const [ia, setIa] = useState<{ criterios: string; cargando?: boolean; r?: Sugerencia } | null>(null);
  const [encima, setEncima] = useState("");

  const mesas = data.tables.toSorted(natural);
  const ids = new Set(mesas.map((t) => t.id));
  const porSentar = data.guests.filter((g) => g.status !== "no" && !ids.has(g.tableId));
  const lado = new Map(data.invitations.map((i) => [i.id, i.side]));
  const grupos = data.invitations
    .map((inv) => ({ inv, gente: porSentar.filter((g) => g.invitationId === inv.id) }))
    .filter((g) => g.gente.length)
    .sort((a, b) => a.inv.name.localeCompare(b.inv.name, "es"));
  const vivos = elegidos.filter((id) => data.guests.some((g) => g.id === id));

  const alternar = (lista: string[]) =>
    setElegidos((e) => (lista.every((x) => e.includes(x)) ? e.filter((x) => !lista.includes(x)) : [...new Set([...e, ...lista])]));
  const sentar = (tableId: string, quienes: string[]) => {
    const mover = quienes.filter((id) => data.guests.some((g) => g.id === id && g.tableId !== tableId));
    const antes = data.guests.filter((g) => mover.includes(g.id));
    if (!mover.length) return;
    cambiar(
      mover.map((id): Op => ({ op: "update", col: "guests", id, value: { tableId } })),
      {
        texto: tableId ? `${plural(mover.length, "persona", "personas")} a ${data.tables.find((t) => t.id === tableId)?.name}` : "Sin mesa",
        deshacer: () => cambiar(antes.map((g): Op => ({ op: "update", col: "guests", id: g.id, value: { tableId: g.tableId } }))),
      },
    );
    setElegidos([]);
  };

  const ficha = (g: Guest) => (
    <button
      key={g.id}
      className={`ficha ${lado.get(g.invitationId) ?? ""} ${g.status}`}
      aria-pressed={vivos.includes(g.id)}
      title={g.status === "pendiente" ? "Aún no confirma" : g.diet || undefined}
      draggable
      onDragStart={(e) => {
        const lista = vivos.includes(g.id) ? vivos : [g.id];
        e.dataTransfer.setData("text/plain", JSON.stringify(lista));
      }}
      onClick={() => alternar([g.id])}
    >
      {g.name}
      {g.diet && <span aria-label={`Dieta: ${g.diet}`}> ✱</span>}
    </button>
  );
  const recibir = (tableId: string) => ({
    onDragOver: (e: React.DragEvent) => {
      e.preventDefault();
      setEncima(tableId || "fuera");
    },
    onDragLeave: () => setEncima(""),
    onDrop: (e: React.DragEvent) => {
      e.preventDefault();
      setEncima("");
      try {
        const l: unknown = JSON.parse(e.dataTransfer.getData("text/plain"));
        if (Array.isArray(l)) sentar(tableId, l.filter((x) => typeof x === "string"));
      } catch {
        // Se arrastró algo que no es un invitado.
      }
    },
  });

  const existe = edita && ids.has(edita.id);
  const guardar = () => {
    if (!edita) return;
    const { cantidad, ...mesa } = edita;
    if (existe) {
      if (cambiar([{ op: "update", col: "tables", id: mesa.id, value: mesa }])) setEdita(null);
      return;
    }
    const desde = mesas.length;
    const ops = Array.from({ length: cantidad }, (_, i): Op => ({
      op: "create",
      col: "tables",
      value: { id: uid(), name: cantidad === 1 ? mesa.name : `Mesa ${desde + i + 1}`, capacity: mesa.capacity },
    }));
    if (cambiar(ops)) setEdita(null);
  };

  const pedir = async () => {
    if (!ia) return;
    setIa({ ...ia, cargando: true });
    try {
      const r = await fetch("/api/ai/mesas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ criterios: ia.criterios }),
      });
      const j = (await r.json()) as Sugerencia & { error?: string };
      if (!r.ok) throw new Error(j.error);
      setIa((x) => x && { ...x, cargando: false, r: j });
    } catch (e) {
      avisar({ texto: (e instanceof Error && e.message) || "No se pudo consultar. Prueben de nuevo.", malo: true });
      setIa((x) => x && { ...x, cargando: false });
    }
  };
  const nombreDe = (id: string) => data.guests.find((g) => g.id === id)?.name ?? "";

  return (
    <>
      <h1>Mesas</h1>
      <p className="bajada">
        {mesas.length
          ? `${plural(mesas.reduce((n, t) => n + t.capacity, 0), "puesto", "puestos")} en ${plural(mesas.length, "mesa", "mesas")}. ${plural(porSentar.length, "persona", "personas")} por sentar.`
          : "Creen las mesas y luego toquen a cada persona para sentarla."}
      </p>
      <div className="acciones">
        <button className="btn" onClick={() => setEdita({ id: uid(), name: `Mesa ${mesas.length + 1}`, capacity: 10, cantidad: mesas.length ? 1 : 10 })}>Agregar mesas</button>
        {hayIA && mesas.length > 0 && porSentar.length > 0 && (
          <button className="btn suave" onClick={() => setIa({ criterios: "" })}>Que Claude proponga</button>
        )}
        {mesas.length > 0 && <button className="btn suave" onClick={() => window.print()}>Imprimir</button>}
      </div>

      <div className="salon">
        <section className={`por-sentar ${encima === "fuera" ? "encima" : ""}`} {...recibir("")}>
          <h2>Por sentar <small>{porSentar.length}</small></h2>
          {grupos.map(({ inv, gente }) => (
            <div key={inv.id} className="grupo-mesa">
              <button className="enlace" onClick={() => alternar(gente.map((g) => g.id))}>{inv.name}</button>
              <div className="fichas">{gente.map(ficha)}</div>
            </div>
          ))}
          {!porSentar.length && (
            <p className="meta">{data.guests.length ? "Todos tienen mesa." : <Link href="/invitados">Agreguen invitados primero</Link>}</p>
          )}
        </section>

        <ul className="mesas">
          {mesas.map((t) => {
            const gente = ocupantes(data, t.id).sort((a, b) => a.invitationId.localeCompare(b.invitationId) || a.name.localeCompare(b.name, "es"));
            const lleno = gente.length > t.capacity;
            const puestos = Math.max(t.capacity, gente.length);
            return (
              <li key={t.id} className={`mesa ${lleno ? "llena" : ""} ${encima === t.id ? "encima" : ""}`} {...recibir(t.id)}>
                <div className="mesa-cabeza">
                  <svg viewBox="0 0 100 100" aria-hidden="true">
                    <circle cx="50" cy="50" r="27" className="tablero" />
                    {Array.from({ length: puestos }, (_, i) => {
                      const a = (i / puestos) * 2 * Math.PI - Math.PI / 2;
                      const g = gente[i];
                      return <circle key={i} cx={50 + 40 * Math.cos(a)} cy={50 + 40 * Math.sin(a)} r={Math.min(6, 95 / puestos)} className={`silla ${g ? (lado.get(g.invitationId) ?? "") : ""}`} />;
                    })}
                    <text x="50" y="56">{gente.length}/{t.capacity}</text>
                  </svg>
                  <div>
                    <h3>{t.name}</h3>
                    <button className="enlace" aria-label={`Editar ${t.name}`} onClick={() => setEdita({ ...t, cantidad: 1 })}>Editar</button>
                    {lleno && <p className="tarde meta">Sobran {gente.length - t.capacity}</p>}
                  </div>
                </div>
                <div className="fichas">{gente.map(ficha)}</div>
                {vivos.length > 0 && <button className="btn chico" onClick={() => sentar(t.id, vivos)}>Sentar aquí ({vivos.length})</button>}
              </li>
            );
          })}
        </ul>
      </div>
      {!mesas.length && <Vacio titulo="Todavía no hay mesas">Pregunten al centro de eventos cuántas caben y de cuántas personas son.</Vacio>}

      {vivos.length > 0 && (
        <div className="seleccion">
          <span>{plural(vivos.length, "elegido", "elegidos")}. Toquen “Sentar aquí” en una mesa.</span>
          {vivos.some((id) => ids.has(data.guests.find((g) => g.id === id)?.tableId ?? "")) && <button onClick={() => sentar("", vivos)}>Quitar de la mesa</button>}
          <button onClick={() => setElegidos([])}>Cancelar</button>
        </div>
      )}

      {edita && (
        <Hoja
          titulo={existe ? "Editar mesa" : "Agregar mesas"}
          cerrar={() => setEdita(null)}
          guardar={guardar}
          eliminar={
            existe
              ? () => {
                  const { cantidad: _, ...mesa } = edita;
                  const original = data.tables.find((t) => t.id === mesa.id)!;
                  const sentados = data.guests.filter((g) => g.tableId === mesa.id);
                  eliminar(
                    [{ op: "delete", col: "tables", id: mesa.id }],
                    [{ op: "create", col: "tables", value: original }, ...sentados.map((g): Op => ({ op: "update", col: "guests", id: g.id, value: { tableId: mesa.id } }))],
                    `${original.name} eliminada`,
                  );
                  setEdita(null);
                }
              : undefined
          }
        >
          {!existe && (
            <Campo label="¿Cuántas mesas?">
              <input type="number" min={1} max={60} required value={edita.cantidad || ""} onChange={(e) => setEdita({ ...edita, cantidad: Math.min(60, Number(e.target.value)) })} />
            </Campo>
          )}
          {(existe || edita.cantidad === 1) && (
            <Campo label="Nombre">
              <input required maxLength={200} value={edita.name} onChange={(e) => setEdita({ ...edita, name: e.target.value })} />
            </Campo>
          )}
          <Campo label="Personas por mesa">
            <input type="number" min={1} max={40} required value={edita.capacity || ""} onChange={(e) => setEdita({ ...edita, capacity: Number(e.target.value) })} />
          </Campo>
        </Hoja>
      )}

      {ia && (
        <Hoja
          titulo="Propuesta de mesas"
          cerrar={() => setIa(null)}
          bloqueado={ia.cargando || (ia.r && !ia.r.ops.length)}
          textoGuardar={ia.cargando ? "Pensando…" : ia.r ? "Aplicar" : "Pedir propuesta"}
          guardar={() => {
            if (!ia.r) return void pedir();
            const ops = ia.r.ops;
            const antes = data.guests.filter((g) => ops.some((o) => o.op === "update" && o.id === g.id));
            cambiar(ops, {
              texto: `${plural(ops.length, "persona sentada", "personas sentadas")}`,
              deshacer: () => cambiar(antes.map((g): Op => ({ op: "update", col: "guests", id: g.id, value: { tableId: g.tableId } }))),
            });
            setIa(null);
          }}
        >
          {!ia.r ? (
            <Campo label="¿Algo que deba considerar?" ayuda="Se envían a Claude los nombres, grupos y notas de los invitados, sin teléfonos. No mueve a quien ya tiene mesa." ancho>
              <textarea rows={5} maxLength={3000} disabled={ia.cargando} placeholder="Los papás en la Mesa 1. Los de la universidad juntos y cerca de la pista. Jorge y Patricia separados." value={ia.criterios} onChange={(e) => setIa({ ...ia, criterios: e.target.value })} />
            </Campo>
          ) : (
            <div className="ancho">
              <p>{ia.r.explicacion}</p>
              {ia.r.sinLugar > 0 && <p className="tarde">{plural(ia.r.sinLugar, "persona queda", "personas quedan")} sin mesa.</p>}
              <ul className="plan">
                {mesas.map((t) => {
                  const van = ia.r!.ops.flatMap((o) => (o.op === "update" && o.col === "guests" && o.value.tableId === t.id ? [nombreDe(o.id)] : []));
                  return van.length ? <li key={t.id}><strong>{t.name}</strong> {van.join(", ")}</li> : null;
                })}
              </ul>
            </div>
          )}
        </Hoja>
      )}
    </>
  );
}
