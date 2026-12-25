import { z } from "zod";
import type { Data, OpGenerica } from "./types";
import { hoyCL } from "./util";

export const rsvpSchema = z.object({
  id: z.string().min(1).max(64),
  guests: z
    .array(z.object({ id: z.string().max(64), status: z.enum(["si", "no"]), diet: z.string().trim().max(200) }))
    .min(1)
    .max(40),
  song: z.string().trim().max(200),
  message: z.string().trim().max(1000),
});

/** Traduce la respuesta de un invitado a cambios, limitados a su propia invitación. */
export function opsDeRsvp(
  data: Data,
  r: z.infer<typeof rsvpSchema>,
  ahora = new Date(),
): { ops: OpGenerica[] } | { error: string; status: number } {
  const inv = data.invitations.find((i) => i.id === r.id);
  if (!inv) return { error: "No encontramos esta invitación.", status: 404 };
  const limite = data.settings[0]?.rsvpDeadline;
  if (limite && hoyCL(ahora) > limite) {
    return { error: "El plazo para confirmar ya terminó. Escríbeles directamente a los novios.", status: 403 };
  }
  const suyos = new Set(data.guests.filter((g) => g.invitationId === inv.id).map((g) => g.id));
  if (r.guests.some((g) => !suyos.has(g.id))) return { error: "Esa persona no es parte de esta invitación.", status: 400 };
  return {
    ops: [
      ...r.guests.map((g): OpGenerica => ({
        op: "update",
        col: "guests",
        id: g.id,
        value: { status: g.status, diet: g.diet, ...(g.status === "no" ? { tableId: "" } : {}) },
      })),
      {
        op: "update",
        col: "invitations",
        id: inv.id,
        value: { song: r.song, message: r.message, respondedAt: ahora.toISOString() },
      },
    ],
  };
}
