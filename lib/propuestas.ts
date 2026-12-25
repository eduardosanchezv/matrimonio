import { z } from "zod";
import { CATEGORIAS, ESTADOS_PROVEEDOR, ESTADOS_TAREA, RESPONSABLES, type Data, type Op } from "./types";
import { uid } from "./util";

// La IA nunca escribe directo: entrega esta propuesta y los novios deciden qué aplicar.
export const cambioSchema = z.object({
  accion: z.enum(["crear", "editar", "eliminar"]),
  tipo: z.enum(["tarea", "proveedor", "momento", "invitacion"]),
  id: z.string(),
  titulo: z.string(),
  categoria: z.string(),
  fecha: z.string(),
  hora: z.string(),
  responsable: z.string(),
  estado: z.string(),
  monto: z.number(),
  notas: z.string(),
  integrantes: z.array(z.string()),
});
export const propuestaSchema = z.object({ mensaje: z.string(), cambios: z.array(cambioSchema).min(1).max(80) });
export type Cambio = z.infer<typeof cambioSchema>;
export type Propuesta = z.infer<typeof propuestaSchema>;

const texto = (description: string) => ({ type: "string" as const, description });
const propiedades = {
  accion: { type: "string" as const, enum: ["crear", "editar", "eliminar"] },
  tipo: { type: "string" as const, enum: ["tarea", "proveedor", "momento", "invitacion"] },
  id: texto("Id existente al editar o eliminar. Vacío al crear."),
  titulo: texto("Nombre de la tarea, proveedor, momento del día o invitación (ej: Familia Pérez)."),
  categoria: texto(`Solo tareas y proveedores. Una de: ${CATEGORIAS.join(", ")}.`),
  fecha: texto("Solo tareas: fecha límite YYYY-MM-DD."),
  hora: texto("Solo momentos: HH:MM en 24 horas."),
  responsable: texto(`Tareas: ${RESPONSABLES.join(", ")}. Momentos: texto libre.`),
  estado: texto(`Tareas: ${ESTADOS_TAREA.join(", ")}. Proveedores: ${ESTADOS_PROVEEDOR.join(", ")}.`),
  monto: { type: "number" as const, description: "Solo proveedores: total en pesos chilenos. 0 si no aplica." },
  notas: texto("Detalle útil y breve. Al editar, reemplaza las notas actuales."),
  integrantes: { type: "array" as const, items: { type: "string" as const }, description: "Solo invitaciones: nombre de cada persona." },
};

export const herramientaPropuesta = {
  name: "proponer_cambios",
  description:
    "Muestra a los novios una lista de cambios para que elijan cuáles aplicar. Úsala cuando pidan agregar, cambiar, reprogramar o borrar algo, o cuando detectes cosas que faltan en su plan. Nada se guarda hasta que ellos lo aprueban. Úsala una sola vez por respuesta y como último paso. Al editar, deja vacíos (o en 0) los campos que no cambian. Las invitaciones solo se pueden crear.",
  strict: true,
  input_schema: {
    type: "object" as const,
    properties: {
      mensaje: texto("Lo que leerán los novios junto a la propuesta: qué propones y por qué. Breve."),
      cambios: {
        type: "array" as const,
        items: {
          type: "object" as const,
          properties: propiedades,
          required: Object.keys(propiedades),
          additionalProperties: false,
        },
      },
    },
    required: ["mensaje", "cambios"],
    additionalProperties: false,
  },
};

const es = <T extends string>(v: string, lista: readonly T[]) => (lista.includes(v as T) ? (v as T) : undefined);
const fechaOk = (f: string) => (z.iso.date().safeParse(f).success ? f : undefined);
const horaOk = (h: string) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(h) ? h : undefined);
const cat = (c: string) => CATEGORIAS.find((x) => x.toLowerCase() === c.toLowerCase());
const limpio = <T extends object>(o: T) =>
  Object.fromEntries(Object.entries(o).filter(([, x]) => x !== undefined && x !== "")) as Partial<T>;

/** Traduce un cambio propuesto a operaciones reales. Vacío si no se puede aplicar. */
export function opsDeCambio(c: Cambio, data: Data): Op[] {
  const titulo = c.titulo.trim().slice(0, 200);
  const notes = c.notas.trim().slice(0, 4000);
  const monto = Math.max(0, Math.min(1_000_000_000, Math.round(c.monto) || 0));

  if (c.accion === "crear") {
    if (!titulo) return [];
    if (c.tipo === "tarea") {
      return [{ op: "create", col: "tasks", value: {
        id: uid(), title: titulo, category: cat(c.categoria) ?? "Día D", due: fechaOk(c.fecha) ?? "",
        owner: es(c.responsable, RESPONSABLES) ?? "ambos", status: es(c.estado, ESTADOS_TAREA) ?? "pendiente", key: false, notes,
      } }];
    }
    if (c.tipo === "proveedor") {
      return [{ op: "create", col: "vendors", value: {
        id: uid(), name: titulo, category: cat(c.categoria) ?? "Fiesta", contact: "", phone: "", url: "",
        status: es(c.estado, ESTADOS_PROVEEDOR) ?? "por_cotizar", total: monto, notes, payments: [],
      } }];
    }
    if (c.tipo === "momento") {
      return [{ op: "create", col: "moments", value: {
        id: uid(), time: horaOk(c.hora) ?? "", title: titulo, place: "", owner: c.responsable.slice(0, 200), notes,
      } }];
    }
    const invitationId = uid();
    const nombres = c.integrantes.map((n) => n.trim().slice(0, 200)).filter(Boolean);
    return [
      { op: "create", col: "invitations", value: {
        id: invitationId, name: titulo, side: "ambos", phone: "", sent: false, paper: false, respondedAt: "", message: "", song: "", notes,
      } },
      ...(nombres.length ? nombres : [titulo]).map((name): Op => ({ op: "create", col: "guests", value: {
        id: uid(), invitationId, name, kind: "adulto", status: "pendiente", diet: "", tableId: "",
      } })),
    ];
  }

  if (c.tipo === "invitacion") return [];
  const col = ({ tarea: "tasks", proveedor: "vendors", momento: "moments" } as const)[c.tipo];
  if (!(data[col] as { id: string }[]).some((f) => f.id === c.id)) return [];
  if (c.accion === "eliminar") return [{ op: "delete", col, id: c.id }];

  if (col === "tasks") {
    const value = limpio({ title: titulo, category: cat(c.categoria), due: fechaOk(c.fecha), owner: es(c.responsable, RESPONSABLES), status: es(c.estado, ESTADOS_TAREA), notes });
    return Object.keys(value).length ? [{ op: "update", col, id: c.id, value }] : [];
  }
  if (col === "vendors") {
    const value = limpio({ name: titulo, category: cat(c.categoria), status: es(c.estado, ESTADOS_PROVEEDOR), total: monto || undefined, notes });
    return Object.keys(value).length ? [{ op: "update", col, id: c.id, value }] : [];
  }
  const value = limpio({ title: titulo, time: horaOk(c.hora), owner: c.responsable.slice(0, 200), notes });
  return Object.keys(value).length ? [{ op: "update", col, id: c.id, value }] : [];
}
