"use client";
import { useState } from "react";
import { useBoda } from "@/components/Provider";
import { Campo, descargar, Hoja, Opciones, Vacio } from "@/components/ui";
import { NOMBRE_ASISTENCIA, NOMBRE_TIPO, type Guest, type Invitation, type Op } from "@/lib/types";
import { aCSV, fechaCorta, leerListaInvitados, nombreNovios, plural, resumenInvitados, sinTildes, telefonoWhatsapp, uid } from "@/lib/util";

const LADOS = { ambos: "De ambos", novia: "De la novia", novio: "Del novio" };
const nuevoGuest = (invitationId: string, name = ""): Guest => ({
  id: uid(), invitationId, name, kind: "adulto", status: "pendiente", diet: "", tableId: "",
});
const nuevaInv = (name = "", phone = ""): Invitation => ({
  id: uid(), name, phone, side: "ambos", sent: false, paper: false, respondedAt: "", message: "", song: "", notes: "",
});

export default function Invitados() {
  const { data, settings: s, cambiar, eliminar, avisar } = useBoda();
  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState("");
  const [edita, setEdita] = useState<{ inv: Invitation; gente: Guest[] } | null>(null);
  const [pegar, setPegar] = useState<{ texto: string; side: Invitation["side"] } | null>(null);
  const r = resumenInvitados(data.guests);
  const de = (id: string) => data.guests.filter((g) => g.invitationId === id).sort((a, b) => a.name.localeCompare(b.name, "es"));

  const visibles = data.invitations
    .map((inv) => ({ inv, gente: de(inv.id) }))
    .filter(({ inv, gente }) => {
      if (busca && !sinTildes([inv.name, ...gente.map((g) => g.name)].join(" ")).includes(sinTildes(busca))) return false;
      if (filtro === "sin-enviar") return !inv.sent && !inv.paper;
      if (filtro === "dieta") return gente.some((g) => g.diet);
      return !filtro || gente.some((g) => g.status === filtro);
    })
    .sort((a, b) => a.inv.name.localeCompare(b.inv.name, "es"));

  const enlace = (inv: Invitation) => `${window.location.origin}/invitacion/${inv.id}`;
  const whatsapp = (inv: Invitation) => {
    const texto = `¡Hola! ${s.inviteText || "Nos casamos y queremos celebrarlo contigo."}\n\nAquí está tu invitación, con todos los detalles y para confirmar asistencia${s.rsvpDeadline ? ` antes del ${fechaCorta(s.rsvpDeadline)}` : ""}:\n${enlace(inv)}\n\n${nombreNovios(s)}`;
    window.open(`https://wa.me/${telefonoWhatsapp(inv.phone)}?text=${encodeURIComponent(texto)}`, "_blank", "noopener");
    if (!inv.sent) {
      cambiar([{ op: "update", col: "invitations", id: inv.id, value: { sent: true } }], {
        texto: "Marcada como enviada",
        deshacer: () => cambiar([{ op: "update", col: "invitations", id: inv.id, value: { sent: false } }]),
      });
    }
  };
  const copiar = async (inv: Invitation) => {
    try {
      await navigator.clipboard.writeText(enlace(inv));
      avisar({ texto: "Enlace copiado" });
    } catch {
      window.prompt("Copia el enlace:", enlace(inv));
    }
  };

  const existe = edita && data.invitations.some((i) => i.id === edita.inv.id);
  const guardar = () => {
    if (!edita) return;
    const { inv } = edita;
    const gente = edita.gente.filter((g) => g.name.trim());
    if (!gente.length) return avisar({ texto: "Agreguen al menos una persona a la invitación.", malo: true });
    const antes = de(inv.id);
    // Solo se envía lo que cambió, para no pisar una confirmación que llegue justo ahora.
    const original = data.invitations.find((i) => i.id === inv.id);
    const { name, phone, side, sent, paper, notes } = inv;
    const ops: Op[] = [
      original
        ? { op: "update", col: "invitations", id: inv.id, value: { name, phone, side, sent, paper, notes } }
        : { op: "create", col: "invitations", value: inv },
      ...antes.filter((a) => !gente.some((g) => g.id === a.id)).map((a): Op => ({ op: "delete", col: "guests", id: a.id })),
      ...gente.flatMap((g): Op[] => {
        const previo = antes.find((a) => a.id === g.id);
        if (!previo) return [{ op: "create", col: "guests", value: g }];
        const value: Partial<Guest> = {};
        if (g.name !== previo.name) value.name = g.name;
        if (g.kind !== previo.kind) value.kind = g.kind;
        if (g.diet !== previo.diet) value.diet = g.diet;
        return Object.keys(value).length ? [{ op: "update", col: "guests", id: g.id, value }] : [];
      }),
    ];
    if (cambiar(ops, original ? undefined : { texto: "Invitación agregada" })) setEdita(null);
  };

  const leidas = pegar ? leerListaInvitados(pegar.texto) : [];
  const importar = () => {
    if (!pegar) return;
    const ops = leidas.flatMap((l): Op[] => {
      const inv = { ...nuevaInv(l.name, l.phone), side: pegar.side };
      return [
        { op: "create", col: "invitations", value: inv },
        ...l.members.map((m): Op => ({ op: "create", col: "guests", value: nuevoGuest(inv.id, m.slice(0, 200)) })),
      ];
    });
    if (ops.length > 1500) return avisar({ texto: "Son muchas de una vez. Péguenlas en dos partes.", malo: true });
    if (cambiar(ops, { texto: plural(leidas.length, "invitación agregada", "invitaciones agregadas") })) setPegar(null);
  };

  const exportar = () => {
    const mesa = new Map(data.tables.map((t) => [t.id, t.name]));
    descargar(
      "invitados.csv",
      aCSV([
        ["Invitación", "Persona", "Tipo", "Asistencia", "Alimentación", "Mesa", "Lado", "Teléfono", "Canción", "Mensaje"],
        ...data.invitations
          .toSorted((a, b) => a.name.localeCompare(b.name, "es"))
          .flatMap((i) =>
            de(i.id).map((g) => [i.name, g.name, NOMBRE_TIPO[g.kind], NOMBRE_ASISTENCIA[g.status], g.diet, mesa.get(g.tableId) ?? "", LADOS[i.side], i.phone, i.song, i.message]),
          ),
      ]),
      "text/csv;charset=utf-8",
    );
  };

  return (
    <>
      <h1>Invitados</h1>
      <dl className="resumen">
        <div><dt>Total</dt><dd>{r.total}</dd></div>
        <div><dt>Confirman</dt><dd className="si">{r.si}</dd></div>
        <div><dt>No van</dt><dd>{r.no}</dd></div>
        <div><dt>Sin respuesta</dt><dd>{r.pendiente}</dd></div>
      </dl>
      <div className="acciones">
        <button className="btn" onClick={() => { const inv = nuevaInv(); setEdita({ inv, gente: [nuevoGuest(inv.id)] }); }}>Agregar invitación</button>
        <button className="btn suave" onClick={() => setPegar({ texto: "", side: "ambos" })}>Pegar una lista</button>
        {r.total > 0 && <button className="btn suave" onClick={exportar}>Descargar Excel (CSV)</button>}
      </div>

      {data.invitations.length > 0 && (
        <div className="filtros">
          <select aria-label="Filtrar" value={filtro} onChange={(e) => setFiltro(e.target.value)}>
            <option value="">Todas</option>
            <option value="sin-enviar">Sin enviar</option>
            <option value="pendiente">Sin respuesta</option>
            <option value="si">Con confirmados</option>
            <option value="no">Con personas que no van</option>
            <option value="dieta">Con dieta especial</option>
          </select>
          <input type="search" aria-label="Buscar" placeholder="Buscar persona o familia" value={busca} onChange={(e) => setBusca(e.target.value)} />
        </div>
      )}

      <ul className="tarjetas">
        {visibles.map(({ inv, gente }) => (
          <li key={inv.id} className="tarjeta">
            <div className="titulo-fila">
              <h3>{inv.name}</h3>
              <button className="enlace" onClick={() => setEdita({ inv, gente })} aria-label={`Editar ${inv.name}`}>Editar</button>
            </div>
            <p className="meta">
              {[LADOS[inv.side], inv.respondedAt ? "Respondió" : inv.sent ? "Enviada" : inv.paper ? "Entregada en papel" : "Sin enviar"].join(" · ")}
            </p>
            <ul className="personas">
              {gente.map((g) => (
                <li key={g.id}>
                  <span>
                    {g.name}
                    {g.kind !== "adulto" && <small> {NOMBRE_TIPO[g.kind]}</small>}
                    {g.diet && <small className="dieta"> {g.diet}</small>}
                  </span>
                  <Opciones
                    label={`Asistencia de ${g.name}`}
                    className={`asistencia ${g.status}`}
                    valor={g.status}
                    opciones={NOMBRE_ASISTENCIA}
                    cambiar={(status) => cambiar([{ op: "update", col: "guests", id: g.id, value: { status, ...(status === "no" ? { tableId: "" } : {}) } }])}
                  />
                </li>
              ))}
            </ul>
            {inv.message && <blockquote>{inv.message}</blockquote>}
            {inv.song && <p className="meta">Pidió: {inv.song}</p>}
            <div className="acciones">
              <button className="btn chico suave" onClick={() => whatsapp(inv)}>{inv.sent ? "Reenviar" : "Enviar"} por WhatsApp</button>
              <button className="btn chico suave" onClick={() => copiar(inv)}>Copiar enlace</button>
              <a className="btn chico suave" href={`/invitacion/${inv.id}`} target="_blank" rel="noreferrer">Ver</a>
            </div>
          </li>
        ))}
      </ul>
      {!visibles.length && (
        <Vacio titulo={data.invitations.length ? "Nadie coincide" : "Partan por la lista"}>
          {data.invitations.length
            ? "Prueben con otro filtro."
            : "Cada invitación agrupa a una familia o pareja y tiene su propio enlace para confirmar. Si ya tienen la lista en Excel o WhatsApp, péguenla."}
        </Vacio>
      )}

      {edita && (
        <Hoja
          titulo={existe ? "Editar invitación" : "Nueva invitación"}
          cerrar={() => setEdita(null)}
          guardar={guardar}
          eliminar={
            existe
              ? () => {
                  const original = data.invitations.find((i) => i.id === edita.inv.id)!;
                  eliminar(
                    [{ op: "delete", col: "invitations", id: original.id }],
                    [{ op: "create", col: "invitations", value: original }, ...de(original.id).map((g): Op => ({ op: "create", col: "guests", value: g }))],
                    "Invitación eliminada",
                  );
                  setEdita(null);
                }
              : undefined
          }
        >
          <Campo label="Nombre de la invitación" ayuda="Así aparece en la invitación digital" ancho>
            <input required maxLength={200} placeholder="Familia Pérez Soto" value={edita.inv.name} onChange={(e) => setEdita({ ...edita, inv: { ...edita.inv, name: e.target.value } })} />
          </Campo>
          <Campo label="Teléfono (WhatsApp)">
            <input type="tel" maxLength={40} placeholder="9 1234 5678" value={edita.inv.phone} onChange={(e) => setEdita({ ...edita, inv: { ...edita.inv, phone: e.target.value } })} />
          </Campo>
          <Campo label="Lado">
            <Opciones valor={edita.inv.side} opciones={LADOS} cambiar={(side) => setEdita({ ...edita, inv: { ...edita.inv, side } })} />
          </Campo>
          <fieldset className="ancho">
            <legend>Personas</legend>
            {edita.gente.map((g, i) => {
              const poner = (c: Partial<Guest>) => setEdita({ ...edita, gente: edita.gente.map((x, j) => (j === i ? { ...x, ...c } : x)) });
              return (
                <div className="fila-persona" key={g.id}>
                  <input aria-label="Nombre" placeholder="Nombre" maxLength={200} value={g.name} onChange={(e) => poner({ name: e.target.value })} />
                  <Opciones label="Tipo" valor={g.kind} opciones={NOMBRE_TIPO} cambiar={(kind) => poner({ kind })} />
                  <input aria-label="Alimentación" placeholder="Alergia o dieta" maxLength={200} value={g.diet} onChange={(e) => poner({ diet: e.target.value })} />
                  <button type="button" className="icono" aria-label={`Quitar a ${g.name || "esta persona"}`} onClick={() => setEdita({ ...edita, gente: edita.gente.filter((_, j) => j !== i) })}>✕</button>
                </div>
              );
            })}
            <button type="button" className="btn chico suave" onClick={() => setEdita({ ...edita, gente: [...edita.gente, nuevoGuest(edita.inv.id)] })}>Agregar persona</button>
          </fieldset>
          <Campo label="Notas" ayuda="Solo las ven ustedes. Ayudan a armar las mesas: “compañeros de la U”, “no sentar cerca de Jorge”." ancho>
            <textarea rows={2} maxLength={4000} value={edita.inv.notes} onChange={(e) => setEdita({ ...edita, inv: { ...edita.inv, notes: e.target.value } })} />
          </Campo>
          <label className="check"><input type="checkbox" checked={edita.inv.sent} onChange={(e) => setEdita({ ...edita, inv: { ...edita.inv, sent: e.target.checked } })} />Digital enviada</label>
          <label className="check"><input type="checkbox" checked={edita.inv.paper} onChange={(e) => setEdita({ ...edita, inv: { ...edita.inv, paper: e.target.checked } })} />Física entregada</label>
        </Hoja>
      )}

      {pegar && (
        <Hoja titulo="Pegar una lista" cerrar={() => setPegar(null)} guardar={importar} bloqueado={!leidas.length} textoGuardar={leidas.length ? `Agregar ${leidas.length}` : "Agregar"}>
          <Campo label="Una invitación por línea" ayuda="Familia: personas separadas por coma. El teléfono es opcional, después de un punto y coma." ancho>
            <textarea rows={9} placeholder={"Familia Pérez: Juan, Ana, Pedro; 9 1234 5678\nCarla Soto y Diego Ruiz\nTía Rosa"} value={pegar.texto} onChange={(e) => setPegar({ ...pegar, texto: e.target.value })} />
          </Campo>
          <Campo label="Son invitados">
            <Opciones valor={pegar.side} opciones={LADOS} cambiar={(side) => setPegar({ ...pegar, side })} />
          </Campo>
          {leidas.length > 0 && (
            <p className="meta ancho">
              {plural(leidas.length, "invitación", "invitaciones")}, {plural(leidas.reduce((n, l) => n + l.members.length, 0), "persona", "personas")}.
              La primera: {leidas[0]!.name} ({leidas[0]!.members.join(", ")}).
            </p>
          )}
        </Hoja>
      )}
    </>
  );
}
