"use client";
import Link from "next/link";
import { Copihue, Guirnalda } from "@/components/Copihue";
import { useBoda } from "@/components/Provider";
import { revisar } from "@/lib/alertas";
import { CATEGORIAS } from "@/lib/types";
import { diasEntre, fechaCorta, fechaLarga, hoyCL, nombreNovios, pesos, plural, resumenInvitados, resumenPlata } from "@/lib/util";

export default function Inicio() {
  const { data, settings: s, hayIA, cambiar } = useBoda();
  const hoy = hoyCL();
  const faltan = diasEntre(hoy, s.date);
  const listas = data.tasks.filter((t) => t.status === "listo").length;
  const alertas = revisar(data, hoy);
  const proximas = data.tasks
    .filter((t) => t.status !== "listo" && t.due)
    .sort((a, b) => a.due.localeCompare(b.due) || Number(b.key) - Number(a.key))
    .slice(0, 6);
  const inv = resumenInvitados(data.guests);
  const plata = resumenPlata(data.vendors);
  const areas = CATEGORIAS.map((c) => {
    const de = data.tasks.filter((t) => t.category === c);
    return { c, n: de.length, ok: de.filter((t) => t.status === "listo").length };
  }).filter((a) => a.n);

  return (
    <>
      <section className="portada">
        <Guirnalda />
        <p className="nombres">{nombreNovios(s)}</p>
        <h1>
          {faltan > 0 ? (
            <>
              <strong>{faltan}</strong> {faltan === 1 ? "día" : "días"}
            </>
          ) : faltan === 0 ? (
            "¡Es hoy!"
          ) : (
            "¡Recién casados!"
          )}
        </h1>
        <p>{fechaLarga(s.date)}</p>
        <div className="barra" role="progressbar" aria-label="Avance del checklist" aria-valuenow={listas} aria-valuemin={0} aria-valuemax={data.tasks.length}>
          <i style={{ width: `${data.tasks.length ? (listas / data.tasks.length) * 100 : 0}%` }} />
        </div>
        <p className="chico">
          {listas} de {plural(data.tasks.length, "tarea lista", "tareas listas")}
        </p>
      </section>

      {(!s.novia || !s.novio || !s.ceremonyPlace || !s.partyPlace) && (
        <Link href="/ajustes" className="invita">
          Completen sus nombres, la iglesia y el centro de eventos. Aparecen en la invitación digital. →
        </Link>
      )}

      {alertas.length > 0 && (
        <section>
          <h2>Para que no se les pase</h2>
          <ul className="alertas">
            {alertas.map((a) => (
              <li key={a.id} className={a.nivel}>
                <Link href={a.href}>
                  <strong>{a.texto}</strong>
                  {a.detalle && <span>{a.detalle}</span>}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <div className="titulo-fila">
          <h2>Lo próximo</h2>
          <Link href="/checklist">Ver todo</Link>
        </div>
        <ul className="lista">
          {proximas.map((t) => (
            <li key={t.id} className="tarea">
              <input
                type="checkbox"
                aria-label={`Marcar lista: ${t.title}`}
                checked={false}
                onChange={() =>
                  cambiar([{ op: "update", col: "tasks", id: t.id, value: { status: "listo" } }], {
                    texto: `Lista: ${t.title}`,
                    deshacer: () => cambiar([{ op: "update", col: "tasks", id: t.id, value: { status: t.status } }]),
                  })
                }
              />
              <Link href={`/checklist?tarea=${t.id}`} className="tarea-texto">
                <span className="tarea-titulo">{t.title}</span>
                <span className={`meta ${t.due < hoy ? "tarde" : ""}`}>
                  {fechaCorta(t.due)} · {t.category}
                </span>
              </Link>
            </li>
          ))}
          {!proximas.length && <li className="meta relleno">No quedan tareas con fecha. ¡Qué orden!</li>}
        </ul>
        {hayIA && (
          <Link href="/asistente?revisar=1" className="btn suave">
            Pedirle a Claude que revise qué falta
          </Link>
        )}
      </section>

      <section>
        <h2>Avance por área</h2>
        <div className="jardin">
          {areas.map((a) => (
            <Link key={a.c} href={`/checklist?area=${encodeURIComponent(a.c)}`}>
              <Copihue avance={a.ok / a.n} size={34} />
              <span>{a.c}</span>
              <small>
                {a.ok} de {a.n}
              </small>
            </Link>
          ))}
        </div>
      </section>

      <section className="cifras">
        <Link href="/invitados">
          <span>Confirmados</span>
          <strong>{inv.si}</strong>
          <small>de {plural(inv.total, "invitado", "invitados")}</small>
        </Link>
        <Link href="/proveedores">
          <span>Por pagar</span>
          <strong>{pesos(plata.porPagar)}</strong>
          <small>de {pesos(plata.comprometido)} comprometido</small>
        </Link>
      </section>
    </>
  );
}
