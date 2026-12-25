import { z } from "zod";
import type { Data, Op } from "./types";
import { ocupantes } from "./util";

export const planSchema = z.object({
  asignaciones: z.array(z.object({ mesa: z.string(), personas: z.array(z.string()) })),
  explicacion: z.string(),
});
export type Plan = z.infer<typeof planSchema>;

/**
 * Traduce el plan de la IA (con códigos cortos) a cambios, sin confiar en él:
 * ignora códigos que no existen, repetidos, a quien ya tiene mesa y a quien no cabe.
 */
export function opsDePlan(plan: Plan, data: Data, mesas: Map<string, string>, personas: Map<string, string>) {
  const ops: Op[] = [];
  const puestos = new Set<string>();
  const libres = new Map(data.tables.map((t) => [t.id, t.capacity - ocupantes(data, t.id).length]));
  for (const a of plan.asignaciones) {
    const tableId = mesas.get(a.mesa);
    if (!tableId) continue;
    for (const p of a.personas) {
      const id = personas.get(p);
      const cupo = libres.get(tableId) ?? 0;
      if (!id || puestos.has(id) || cupo <= 0) continue;
      puestos.add(id);
      libres.set(tableId, cupo - 1);
      ops.push({ op: "update", col: "guests", id, value: { tableId } });
    }
  }
  return { ops, sinLugar: [...personas.values()].filter((id) => !puestos.has(id)).length };
}
