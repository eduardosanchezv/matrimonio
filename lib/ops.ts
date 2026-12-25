import { schemas, type Coleccion, type Data, type OpGenerica } from "./types";

type Registro = { id: string } & Record<string, unknown>;
export type Resultado = {
  data: Data;
  puts: { col: Coleccion; value: Registro }[];
  dels: { col: Coleccion; id: string }[];
};

/**
 * Aplica cambios sobre los datos. La usan el navegador (vista inmediata) y el servidor (guardado),
 * así ambos llegan siempre al mismo resultado. Lanza error si un dato no es válido.
 */
export function aplicarOps(actual: Data, ops: OpGenerica[]): Resultado {
  const cols = new Map<Coleccion, Map<string, Registro>>();
  for (const c of Object.keys(schemas) as Coleccion[]) {
    cols.set(c, new Map((actual[c] as Registro[]).map((f) => [f.id, f])));
  }
  const cambios = new Map<string, { col: Coleccion; id: string }>();
  const marcar = (col: Coleccion, id: string) => cambios.set(`${col}:${id}`, { col, id });

  const guardar = (col: Coleccion, valor: unknown) => {
    const fila = schemas[col].parse(valor) as Registro;
    cols.get(col)!.set(fila.id, fila);
    marcar(col, fila.id);
  };
  const borrar = (col: Coleccion, id: string) => {
    if (cols.get(col)!.delete(id)) marcar(col, id);
  };

  for (const op of ops) {
    if (op.op === "create") {
      guardar(op.col, op.value);
    } else if (op.op === "update") {
      const previo = cols.get(op.col)!.get(op.id);
      // Si la otra persona lo borró mientras tanto, la edición no lo revive.
      if (previo) guardar(op.col, { ...previo, ...op.value, id: op.id });
    } else {
      if (op.col === "settings") throw new Error("Los datos del matrimonio no se pueden eliminar");
      if (op.col === "invitations") {
        for (const g of [...cols.get("guests")!.values()]) if (g.invitationId === op.id) borrar("guests", g.id);
      }
      if (op.col === "tables") {
        for (const g of [...cols.get("guests")!.values()]) {
          if (g.tableId === op.id) guardar("guests", { ...g, tableId: "" });
        }
      }
      borrar(op.col, op.id);
    }
  }

  const data = Object.fromEntries([...cols].map(([c, m]) => [c, [...m.values()]])) as unknown as Data;
  const puts: Resultado["puts"] = [];
  const dels: Resultado["dels"] = [];
  for (const { col, id } of cambios.values()) {
    const value = cols.get(col)!.get(id);
    if (value) puts.push({ col, value });
    else dels.push({ col, id });
  }
  return { data, puts, dels };
}
