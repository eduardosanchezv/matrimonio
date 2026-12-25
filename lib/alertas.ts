import type { Data } from "./types";
import { diasEntre, fechaCorta, ocupantes, pesos, plural, resumenInvitados, resumenPlata, sinTildes } from "./util";

export type Alerta = { id: string; nivel: "urgente" | "atento" | "dato"; texto: string; detalle: string; href: string };

/** Revisión automática: cruza todo lo ingresado y avisa lo que se podría estar pasando. No usa IA. */
export function revisar(data: Data, hoy: string): Alerta[] {
  const s = data.settings[0];
  if (!s) return [];
  const faltan = diasEntre(hoy, s.date);
  const out: Alerta[] = [];
  const add = (id: string, nivel: Alerta["nivel"], texto: string, detalle: string, href: string) =>
    out.push({ id, nivel, texto, detalle, href });

  const vencidas = data.tasks.filter((t) => t.status !== "listo" && t.due && t.due < hoy);
  if (vencidas.length) {
    add(
      "vencidas",
      "urgente",
      plural(vencidas.length, "tarea atrasada", "tareas atrasadas"),
      vencidas.slice(0, 3).map((t) => t.title).join(" · "),
      "/checklist",
    );
  }

  for (const v of data.vendors) {
    if (v.status === "descartado") continue;
    for (const p of v.payments) {
      if (p.paid || !p.due) continue;
      const d = diasEntre(hoy, p.due);
      if (d > 14) continue;
      const cuando = d < 0 ? `venció el ${fechaCorta(p.due)}` : d === 0 ? "vence hoy" : `vence el ${fechaCorta(p.due)}`;
      add(`pago-${p.id}`, d <= 3 ? "urgente" : "atento", `Pago a ${v.name} ${cuando}`, `${p.label || "Cuota"}: ${pesos(p.amount)}`, "/proveedores");
    }
  }

  const sinMonto = data.vendors.filter((v) => ["reservado", "pagado"].includes(v.status) && v.total === 0);
  if (sinMonto.length) {
    add(
      "sin-monto",
      "atento",
      "Reservas sin monto anotado",
      `Anoten total, abono y saldo de: ${sinMonto.map((v) => v.name).join(", ")}`,
      "/proveedores",
    );
  }

  const plata = resumenPlata(data.vendors);
  if (s.budget > 0 && plata.comprometido > s.budget) {
    add("presupuesto", "urgente", `Se pasaron del presupuesto en ${pesos(plata.comprometido - s.budget)}`, `Comprometido ${pesos(plata.comprometido)} de ${pesos(s.budget)}`, "/proveedores");
  }

  const inv = resumenInvitados(data.guests);
  if (inv.total === 0) {
    add("sin-invitados", "atento", "Aún no hay lista de invitados", "De ella dependen el banquete, las mesas y las invitaciones", "/invitados");
  }
  const sinEnviar = data.invitations.filter((i) => !i.sent && !i.paper).length;
  if (sinEnviar && faltan <= 90) {
    add("sin-enviar", faltan <= 60 ? "urgente" : "atento", plural(sinEnviar, "invitación sin enviar", "invitaciones sin enviar"), "Lo habitual es enviarlas 2 a 3 meses antes", "/invitados");
  }
  if (inv.pendiente && s.rsvpDeadline && diasEntre(hoy, s.rsvpDeadline) <= 14) {
    add("sin-responder", hoy > s.rsvpDeadline ? "urgente" : "atento", `${plural(inv.pendiente, "invitado", "invitados")} sin responder`, `El plazo para confirmar es el ${fechaCorta(s.rsvpDeadline)}`, "/invitados");
  }

  for (const t of data.tables) {
    const n = ocupantes(data, t.id).length;
    if (n > t.capacity) add(`mesa-${t.id}`, "urgente", `${t.name} tiene ${n} personas y caben ${t.capacity}`, "Muevan a alguien o amplíen la mesa", "/mesas");
  }
  const mesas = new Set(data.tables.map((t) => t.id));
  const sinMesa = data.guests.filter((g) => g.status === "si" && !mesas.has(g.tableId)).length;
  if (sinMesa && faltan <= 45) {
    add("sin-mesa", faltan <= 14 ? "urgente" : "atento", `${plural(sinMesa, "confirmado", "confirmados")} sin mesa`, "", "/mesas");
  }
  const dietas = data.guests.filter((g) => g.status === "si" && g.diet.trim()).length;
  if (dietas && faltan <= 45) {
    add("dietas", "dato", `${plural(dietas, "invitado", "invitados")} con restricción alimentaria`, "Avisen al banquete con nombre y mesa", "/invitados");
  }

  // Cosas que casi todo matrimonio necesita: avisa si no aparecen en ninguna parte.
  const todo = sinTildes(
    [...data.tasks.map((t) => t.title), ...data.vendors.map((v) => `${v.name} ${v.category}`)].join(" | "),
  );
  const esenciales: [string, RegExp][] = [
    ["Inscribir el matrimonio en el Registro Civil", /registro civil|inscri/],
    ["Música o DJ", /\bdj\b|musica/],
    ["Banquete", /banquet|menu|catering/],
    ["Vestido y traje", /vestido|traje/],
    ["Plan de lluvia", /lluvia/],
    ["Transporte", /transporte|auto|traslado/],
  ];
  const ausentes = esenciales.filter(([, re]) => !re.test(todo)).map(([n]) => n);
  if (ausentes.length) add("ausentes", "atento", "No aparece en su lista", ausentes.join(", "), "/checklist");

  const orden = { urgente: 0, atento: 1, dato: 2 };
  return out.sort((a, b) => orden[a.nivel] - orden[b.nivel]);
}
