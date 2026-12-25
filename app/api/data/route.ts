import { NextResponse } from "next/server";
import { z } from "zod";
import { error, haySesion, sinSesion } from "@/lib/auth";
import { ejecutar, leerTodo, store } from "@/lib/store";
import { opSchema } from "@/lib/types";

export async function GET(req: Request) {
  if (!(await haySesion())) return sinSesion();
  const conocida = new URL(req.url).searchParams.get("v");
  // Consulta barata: si nada cambió, no se envían los datos.
  if (conocida !== null && Number(conocida) === (await store().version())) {
    return NextResponse.json({ version: Number(conocida) });
  }
  return NextResponse.json(await leerTodo());
}

export async function POST(req: Request) {
  if (!(await haySesion())) return sinSesion();
  const cuerpo = z.object({ ops: z.array(opSchema).min(1).max(1500) }).safeParse(await req.json().catch(() => null));
  if (!cuerpo.success) return error("No se entendió el cambio.", 400);
  try {
    return NextResponse.json({ version: await ejecutar(cuerpo.data.ops) });
  } catch (e) {
    if (e instanceof z.ZodError) return error(e.issues[0]?.message ?? "Dato inválido", 400);
    throw e;
  }
}
