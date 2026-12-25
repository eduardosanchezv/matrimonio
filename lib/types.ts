import { z } from "zod";

// Sin .default(): en una edición parcial, un valor por defecto pisaría datos ya guardados.
const id = z.string().min(1).max(64).regex(/^[\w-]+$/);
const corto = z.string().max(200);
const nombre = z.string().trim().min(1, "Falta el nombre").max(200);
const largo = z.string().max(4000);
// Con refine y no con unión: así el aviso conserva su texto en español.
const fecha = z.string().refine((v) => !v || z.iso.date().safeParse(v).success, "Fecha inválida");
const hora = z.string().refine((v) => !v || /^([01]\d|2[0-3]):[0-5]\d$/.test(v), "Hora inválida");
const monto = z.number().int().min(0).max(1_000_000_000);
const url = z
  .string()
  .max(1000)
  .refine((v) => !v || z.url({ protocol: /^https?$/, hostname: /^[^\s%]+\.[^\s%]+$/ }).safeParse(v).success, "Ese enlace no es válido. Debe partir con https://");

export const RESPONSABLES = ["ambos", "novio", "novia", "otro"] as const;
export const ESTADOS_TAREA = ["pendiente", "en_curso", "listo"] as const;
export const ESTADOS_PROVEEDOR = ["por_cotizar", "cotizando", "reservado", "pagado", "descartado"] as const;
export const ASISTENCIAS = ["pendiente", "si", "no"] as const;

export const CATEGORIAS = [
  "Trámites",
  "Ceremonia",
  "Fiesta",
  "Animación",
  "Invitados",
  "Vestuario",
  "Decoración",
  "Foto y video",
  "Regalos",
  "Luna de miel",
  "Día D",
] as const;

export const schemas = {
  tasks: z.object({
    id,
    title: nombre,
    category: corto,
    due: fecha,
    owner: z.enum(RESPONSABLES),
    status: z.enum(ESTADOS_TAREA),
    key: z.boolean(),
    notes: largo,
  }),
  invitations: z.object({
    id, // también es el código privado del enlace de invitación
    name: nombre,
    side: z.enum(["ambos", "novio", "novia"]),
    phone: z.string().max(40),
    sent: z.boolean(),
    paper: z.boolean(),
    respondedAt: z.string().max(40),
    message: largo,
    song: corto,
    notes: largo,
  }),
  guests: z.object({
    id,
    invitationId: id,
    name: nombre,
    kind: z.enum(["adulto", "nino", "bebe"]),
    status: z.enum(ASISTENCIAS),
    diet: corto,
    tableId: z.string().max(64),
  }),
  tables: z.object({ id, name: nombre, capacity: z.number().int().min(1).max(40) }),
  vendors: z.object({
    id,
    name: nombre,
    category: corto,
    contact: corto,
    phone: z.string().max(40),
    url,
    status: z.enum(ESTADOS_PROVEEDOR),
    total: monto,
    notes: largo,
    payments: z.array(z.object({ id, label: corto, amount: monto, due: fecha, paid: z.boolean() })).max(40),
  }),
  moments: z.object({ id, time: hora, title: nombre, place: corto, owner: corto, notes: largo }),
  settings: z.object({
    id: z.literal("main"),
    novio: corto,
    novia: corto,
    date: z.iso.date("Falta la fecha del matrimonio"),
    ceremonyTime: hora,
    ceremonyPlace: corto,
    ceremonyMap: url,
    partyTime: hora,
    partyPlace: corto,
    partyMap: url,
    dressCode: corto,
    giftUrl: url,
    giftNote: largo,
    rsvpDeadline: fecha,
    inviteText: largo,
    budget: monto,
  }),
};

export const COLECCIONES = Object.keys(schemas) as Coleccion[];
export type Coleccion = keyof typeof schemas;
export type Fila<C extends Coleccion> = z.infer<(typeof schemas)[C]>;
export type Data = { [C in Coleccion]: Fila<C>[] };

export type Task = Fila<"tasks">;
export type Invitation = Fila<"invitations">;
export type Guest = Fila<"guests">;
export type Mesa = Fila<"tables">;
export type Vendor = Fila<"vendors">;
export type Moment = Fila<"moments">;
export type Settings = Fila<"settings">;

export const opSchema = z.discriminatedUnion("op", [
  z.object({ op: z.literal("create"), col: z.enum(COLECCIONES), value: z.record(z.string(), z.unknown()) }),
  z.object({ op: z.literal("update"), col: z.enum(COLECCIONES), id, value: z.record(z.string(), z.unknown()) }),
  z.object({ op: z.literal("delete"), col: z.enum(COLECCIONES), id }),
]);
export type OpGenerica = z.infer<typeof opSchema>;

export type Op = {
  [C in Coleccion]:
    | { op: "create"; col: C; value: Fila<C> }
    | { op: "update"; col: C; id: string; value: Partial<Fila<C>> }
    | { op: "delete"; col: C; id: string };
}[Coleccion];

export const NOMBRE_ESTADO_TAREA = { pendiente: "Pendiente", en_curso: "En curso", listo: "Listo" };
export const NOMBRE_ESTADO_PROVEEDOR = {
  por_cotizar: "Por cotizar",
  cotizando: "Cotizando",
  reservado: "Reservado",
  pagado: "Pagado",
  descartado: "Descartado",
};
export const NOMBRE_ASISTENCIA = { pendiente: "Sin respuesta", si: "Confirma", no: "No va" };
export const NOMBRE_TIPO = { adulto: "Adulto", nino: "Niño/a", bebe: "Bebé" };

export function dataVacia(): Data {
  return { tasks: [], invitations: [], guests: [], tables: [], vendors: [], moments: [], settings: [] };
}
