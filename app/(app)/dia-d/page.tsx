"use client";
import { useState } from "react";
import { useBoda } from "@/components/Provider";
import { Campo, Hoja, Vacio } from "@/components/ui";
import type { Moment } from "@/lib/types";
import { fechaLarga, uid } from "@/lib/util";

// La fiesta pasa la medianoche: las 01:00 van después de las 23:00.
const orden = (t: string) => (!t ? "99" : t < "06:00" ? `${Number(t.slice(0, 2)) + 24}${t.slice(2)}` : t);

export default function DiaD() {
  const { data, settings: s, cambiar, eliminar } = useBoda();
  const [edita, setEdita] = useState<Moment | null>(null);
  const momentos = data.moments.toSorted((a, b) => orden(a.time).localeCompare(orden(b.time)));
  const existe = edita && data.moments.some((m) => m.id === edita.id);
  const contactos = data.vendors
    .filter((v) => ["reservado", "pagado"].includes(v.status) && (v.phone || v.contact))
    .sort((a, b) => a.name.localeCompare(b.name, "es"));

  return (
    <>
      <h1>Día D</h1>
      <p className="bajada">{fechaLarga(s.date)}. Las horas son un borrador: ajústenlas a la hora de la iglesia e impriman una copia para cada proveedor.</p>
      <div className="acciones">
        <button className="btn" onClick={() => setEdita({ id: uid(), time: "", title: "", place: "", owner: "", notes: "" })}>Agregar momento</button>
        <button className="btn suave" onClick={() => window.print()}>Imprimir</button>
      </div>
      <ol className="horario">
        {momentos.map((m) => (
          <li key={m.id}>
            <button onClick={() => setEdita(m)}>
              <time>{m.time || "Sin hora"}</time>
              <span>
                <strong>{m.title}</strong>
                {(m.owner || m.place) && <small>{[m.owner, m.place].filter(Boolean).join(" · ")}</small>}
                {m.notes && <small>{m.notes}</small>}
              </span>
            </button>
          </li>
        ))}
      </ol>
      {!momentos.length && <Vacio titulo="Sin horario">Agreguen el primer momento del día.</Vacio>}
      {contactos.length > 0 && (
        <section>
          <h2>Contactos del día</h2>
          <ul className="lista">
            {contactos.map((v) => (
              <li key={v.id} className="proveedor">
                <span className="tarea-texto"><span className="tarea-titulo">{v.name}</span><span className="meta">{v.contact}</span></span>
                {v.phone && <a href={`tel:${v.phone.replace(/[^\d+]/g, "")}`}>{v.phone}</a>}
              </li>
            ))}
          </ul>
        </section>
      )}
      {edita && (
        <Hoja
          titulo={existe ? "Editar momento" : "Nuevo momento"}
          cerrar={() => setEdita(null)}
          guardar={() => {
            if (cambiar([existe ? { op: "update", col: "moments", id: edita.id, value: edita } : { op: "create", col: "moments", value: edita }])) setEdita(null);
          }}
          eliminar={
            existe
              ? () => {
                  const original = data.moments.find((m) => m.id === edita.id)!;
                  eliminar([{ op: "delete", col: "moments", id: edita.id }], [{ op: "create", col: "moments", value: original }], "Momento eliminado");
                  setEdita(null);
                }
              : undefined
          }
        >
          <Campo label="Hora"><input type="time" value={edita.time} onChange={(e) => setEdita({ ...edita, time: e.target.value })} /></Campo>
          <Campo label="Responsable"><input maxLength={200} value={edita.owner} onChange={(e) => setEdita({ ...edita, owner: e.target.value })} /></Campo>
          <Campo label="Qué pasa" ancho><input required maxLength={200} value={edita.title} onChange={(e) => setEdita({ ...edita, title: e.target.value })} /></Campo>
          <Campo label="Lugar" ancho><input maxLength={200} value={edita.place} onChange={(e) => setEdita({ ...edita, place: e.target.value })} /></Campo>
          <Campo label="Notas" ancho><textarea rows={3} maxLength={4000} value={edita.notes} onChange={(e) => setEdita({ ...edita, notes: e.target.value })} /></Campo>
        </Hoja>
      )}
    </>
  );
}
