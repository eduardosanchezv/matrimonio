"use client";
import { useState } from "react";
import { useBoda } from "@/components/Provider";
import { Campo, Hoja, Monto, Opciones, Vacio } from "@/components/ui";
import { CATEGORIAS, NOMBRE_ESTADO_PROVEEDOR, type Vendor } from "@/lib/types";
import { fechaCorta, hoyCL, pagadoDe, pesos, resumenPlata, telefonoWhatsapp, uid } from "@/lib/util";

const ORDEN: Vendor["status"][] = ["por_cotizar", "cotizando", "reservado", "pagado", "descartado"];

export default function Proveedores() {
  const { data, settings: s, cambiar, eliminar } = useBoda();
  const [edita, setEdita] = useState<Vendor | null>(null);
  const [presupuesto, setPresupuesto] = useState<number | null>(null);
  const hoy = hoyCL();
  const plata = resumenPlata(data.vendors);
  const pagos = data.vendors
    .filter((v) => v.status !== "descartado")
    .flatMap((v) => v.payments.filter((p) => !p.paid).map((p) => ({ v, p })))
    .sort((a, b) => (a.p.due || "9").localeCompare(b.p.due || "9"));
  const existe = edita && data.vendors.some((v) => v.id === edita.id);
  const base = Math.max(s.budget, plata.comprometido, 1);

  const guardar = () => {
    if (!edita) return;
    const value = { ...edita, payments: edita.payments.filter((p) => p.label.trim() || p.amount) };
    if (value.url && !/^https?:\/\//.test(value.url)) value.url = `https://${value.url}`;
    const ok = existe
      ? cambiar([{ op: "update", col: "vendors", id: value.id, value }])
      : cambiar([{ op: "create", col: "vendors", value }], { texto: "Proveedor agregado" });
    if (ok) setEdita(null);
  };

  return (
    <>
      <h1>Proveedores y plata</h1>
      <section className="plata">
        <div className="titulo-fila">
          <span>{s.budget ? `Presupuesto: ${pesos(s.budget)}` : "Sin presupuesto definido"}</span>
          <button className="enlace" onClick={() => setPresupuesto(s.budget)}>{s.budget ? "Cambiar" : "Definir"}</button>
        </div>
        <div className="barra doble" aria-hidden="true">
          <i className="pagado" style={{ width: `${(plata.pagado / base) * 100}%` }} />
          <i className="porpagar" style={{ width: `${(plata.porPagar / base) * 100}%` }} />
        </div>
        <dl className="resumen">
          <div><dt><b className="punto pagado" />Pagado</dt><dd>{pesos(plata.pagado)}</dd></div>
          <div><dt><b className="punto porpagar" />Por pagar</dt><dd>{pesos(plata.porPagar)}</dd></div>
          {s.budget > 0 && (
            <div>
              <dt>{plata.comprometido > s.budget ? "Excedido" : "Disponible"}</dt>
              <dd className={plata.comprometido > s.budget ? "tarde" : ""}>{pesos(Math.abs(s.budget - plata.comprometido))}</dd>
            </div>
          )}
        </dl>
      </section>

      {pagos.length > 0 && (
        <section>
          <h2>Próximos pagos</h2>
          <ul className="lista">
            {pagos.map(({ v, p }) => (
              <li key={p.id} className="tarea">
                <input
                  type="checkbox"
                  checked={false}
                  aria-label={`Marcar pagado: ${p.label} de ${v.name}`}
                  onChange={() =>
                    cambiar([{ op: "update", col: "vendors", id: v.id, value: { payments: v.payments.map((x) => (x.id === p.id ? { ...x, paid: true } : x)) } }], {
                      texto: "Pago registrado",
                      deshacer: () => cambiar([{ op: "update", col: "vendors", id: v.id, value: { payments: v.payments } }]),
                    })
                  }
                />
                <button className="tarea-texto" onClick={() => setEdita(v)}>
                  <span className="tarea-titulo">{v.name}: {pesos(p.amount)}</span>
                  <span className={`meta ${p.due && p.due < hoy ? "tarde" : ""}`}>{[fechaCorta(p.due), p.label].filter(Boolean).join(" · ")}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="acciones">
        <button className="btn" onClick={() => setEdita({ id: uid(), name: "", category: "Fiesta", contact: "", phone: "", url: "", status: "por_cotizar", total: 0, notes: "", payments: [] })}>Agregar proveedor</button>
      </div>
      {ORDEN.map((e) => {
        const vs = data.vendors.filter((v) => v.status === e).sort((a, b) => a.name.localeCompare(b.name, "es"));
        return vs.length ? (
          <section key={e}>
            <h2 className="grupo">{NOMBRE_ESTADO_PROVEEDOR[e]} <small>{vs.length}</small></h2>
            <ul className="lista">
              {vs.map((v) => (
                <li key={v.id} className="proveedor">
                  <button className="tarea-texto" onClick={() => setEdita(v)}>
                    <span className="tarea-titulo">{v.name}</span>
                    <span className="meta">{[v.category, v.contact].filter(Boolean).join(" · ")}</span>
                  </button>
                  <span className="monto">
                    {v.total ? pesos(v.total) : "Sin monto"}
                    {v.total > 0 && v.status === "reservado" && <small>Falta {pesos(Math.max(0, v.total - pagadoDe(v)))}</small>}
                  </span>
                  {v.phone && <a className="btn chico suave" href={`https://wa.me/${telefonoWhatsapp(v.phone)}`} target="_blank" rel="noreferrer" aria-label={`WhatsApp a ${v.name}`}>WhatsApp</a>}
                </li>
              ))}
            </ul>
          </section>
        ) : null;
      })}
      {!data.vendors.length && <Vacio titulo="Sin proveedores">Agreguen a cada uno con su monto y fechas de pago.</Vacio>}

      {presupuesto !== null && (
        <Hoja titulo="Presupuesto total" cerrar={() => setPresupuesto(null)} guardar={() => cambiar([{ op: "update", col: "settings", id: "main", value: { budget: presupuesto } }]) && setPresupuesto(null)}>
          <Campo label="¿Cuánto quieren gastar como máximo?" ancho><Monto valor={presupuesto} cambiar={setPresupuesto} /></Campo>
        </Hoja>
      )}

      {edita && (
        <Hoja
          titulo={existe ? "Editar proveedor" : "Nuevo proveedor"}
          cerrar={() => setEdita(null)}
          guardar={guardar}
          eliminar={
            existe
              ? () => {
                  const original = data.vendors.find((v) => v.id === edita.id)!;
                  eliminar([{ op: "delete", col: "vendors", id: edita.id }], [{ op: "create", col: "vendors", value: original }], "Proveedor eliminado");
                  setEdita(null);
                }
              : undefined
          }
        >
          <Campo label="Nombre" ancho><input required maxLength={200} value={edita.name} onChange={(e) => setEdita({ ...edita, name: e.target.value })} /></Campo>
          <Campo label="Estado"><Opciones valor={edita.status} opciones={NOMBRE_ESTADO_PROVEEDOR} cambiar={(status) => setEdita({ ...edita, status })} /></Campo>
          <Campo label="Área">
            <select value={edita.category} onChange={(e) => setEdita({ ...edita, category: e.target.value })}>{CATEGORIAS.map((c) => <option key={c}>{c}</option>)}</select>
          </Campo>
          <Campo label="Monto total"><Monto valor={edita.total} cambiar={(total) => setEdita({ ...edita, total })} /></Campo>
          <Campo label="Contacto"><input maxLength={200} value={edita.contact} onChange={(e) => setEdita({ ...edita, contact: e.target.value })} /></Campo>
          <Campo label="Teléfono"><input type="tel" maxLength={40} value={edita.phone} onChange={(e) => setEdita({ ...edita, phone: e.target.value })} /></Campo>
          <Campo label="Web o Instagram"><input inputMode="url" value={edita.url} onChange={(e) => setEdita({ ...edita, url: e.target.value })} /></Campo>
          <fieldset className="ancho">
            <legend>Abonos y saldos</legend>
            {edita.payments.map((p, i) => {
              const poner = (c: Partial<typeof p>) => setEdita({ ...edita, payments: edita.payments.map((x, j) => (j === i ? { ...x, ...c } : x)) });
              return (
                <div className="fila-pago" key={p.id}>
                  <input aria-label="Concepto" placeholder="Abono, saldo…" maxLength={200} value={p.label} onChange={(e) => poner({ label: e.target.value })} />
                  <Monto label="Monto" valor={p.amount} cambiar={(amount) => poner({ amount })} />
                  <input type="date" aria-label="Fecha de pago" value={p.due} onChange={(e) => poner({ due: e.target.value })} />
                  <label className="check"><input type="checkbox" checked={p.paid} onChange={(e) => poner({ paid: e.target.checked })} />Pagado</label>
                  <button type="button" className="icono" aria-label="Quitar pago" onClick={() => setEdita({ ...edita, payments: edita.payments.filter((_, j) => j !== i) })}>✕</button>
                </div>
              );
            })}
            <button type="button" className="btn chico suave" onClick={() => setEdita({ ...edita, payments: [...edita.payments, { id: uid(), label: edita.payments.length ? "Saldo" : "Abono", amount: 0, due: "", paid: false }] })}>Agregar pago</button>
          </fieldset>
          <Campo label="Notas" ayuda="Qué incluye, horario de montaje, condiciones de anulación" ancho><textarea rows={4} maxLength={4000} value={edita.notes} onChange={(e) => setEdita({ ...edita, notes: e.target.value })} /></Campo>
        </Hoja>
      )}
    </>
  );
}
