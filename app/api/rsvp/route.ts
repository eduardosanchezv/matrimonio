import { NextResponse } from "next/server";
import { error, ipDe } from "@/lib/auth";
import { opsDeRsvp, rsvpSchema } from "@/lib/rsvp";
import { ejecutar, leerTodo, store } from "@/lib/store";

// Pública: la única llave es el código aleatorio del enlace de cada invitación.
export async function POST(req: Request) {
  const cuerpo = rsvpSchema.safeParse(await req.json().catch(() => null));
  if (!cuerpo.success) return error("Revisa los datos e inténtalo de nuevo.", 400);
  if ((await store().contar(`rsvp:${ipDe(req)}`, 600)) > 60) return error("Espera unos minutos y prueba de nuevo.", 429);
  const { data } = await leerTodo();
  const r = opsDeRsvp(data, cuerpo.data);
  if ("error" in r) return error(r.error, r.status);
  await ejecutar(r.ops);
  return NextResponse.json({ ok: true });
}
