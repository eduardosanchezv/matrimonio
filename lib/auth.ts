import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

export const COOKIE = "boda_sesion";
export const DURACION = 60 * 60 * 24 * 120;

const resumen = (t: string) => createHash("sha256").update(t).digest();
const clave = () => process.env.APP_PASSWORD ?? "";
// La firma depende de la clave: al cambiarla en Vercel se cierran todas las sesiones.
const firmar = (t: string) => createHmac("sha256", `boda-v1:${clave()}`).update(t).digest("hex");

export const claveCorrecta = (intento: string) =>
  clave().length >= 8 && timingSafeEqual(resumen(intento), resumen(clave()));

export function crearSesion(): string {
  const vence = String(Math.floor(Date.now() / 1000) + DURACION);
  return `${vence}.${firmar(vence)}`;
}

export async function haySesion(): Promise<boolean> {
  if (clave().length < 8) return false;
  const [vence = "", firma = ""] = ((await cookies()).get(COOKIE)?.value ?? "").split(".");
  if (!/^\d+$/.test(vence) || Number(vence) < Date.now() / 1000) return false;
  return timingSafeEqual(resumen(firma), resumen(firmar(vence)));
}

export const error = (mensaje: string, status: number) => NextResponse.json({ error: mensaje }, { status });
export const sinSesion = () => error("Tu sesión terminó. Vuelve a entrar.", 401);
export const ipDe = (req: Request) => (req.headers.get("x-forwarded-for") ?? "local").split(",")[0]!.trim();
