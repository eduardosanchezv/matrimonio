import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";
import { claveCorrecta, COOKIE, crearSesion, DURACION, error, ipDe } from "@/lib/auth";
import { store } from "@/lib/store";

export async function POST(req: Request) {
  const cuerpo = z.object({ password: z.string().max(200) }).safeParse(await req.json().catch(() => null));
  if (!cuerpo.success) return error("Escribe la clave.", 400);
  if ((await store().contar(`login:${ipDe(req)}`, 900)) > 12) {
    return error("Demasiados intentos. Prueba de nuevo en 15 minutos.", 429);
  }
  if (!claveCorrecta(cuerpo.data.password)) return error("Esa clave no es correcta.", 401);
  (await cookies()).set(COOKIE, crearSesion(), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && Boolean(process.env.VERCEL),
    path: "/",
    maxAge: DURACION,
  });
  return NextResponse.json({ ok: true });
}
