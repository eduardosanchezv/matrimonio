import "server-only";
import { promises as fs } from "node:fs";
import path from "node:path";
import { Redis } from "@upstash/redis";
import { aplicarOps, type Resultado } from "./ops";
import { semilla } from "./seed";
import { COLECCIONES, dataVacia, type Data, type OpGenerica } from "./types";

type Escritura = Pick<Resultado, "puts" | "dels">;

interface Store {
  version(): Promise<number>;
  leer(): Promise<Data>;
  escribir(e: Escritura): Promise<number>;
  /** Devuelve true solo la primera vez que alguien lo llama. */
  reclamarSemilla(): Promise<boolean>;
  /** Contador con vencimiento, para limitar intentos. */
  contar(clave: string, segundos: number): Promise<number>;
}

const PRE = "boda:";

class RedisStore implements Store {
  constructor(private r: Redis) {}
  async version() {
    return Number((await this.r.get(`${PRE}version`)) ?? 0);
  }
  async leer() {
    const p = this.r.pipeline();
    for (const c of COLECCIONES) p.hgetall(PRE + c);
    const filas = await p.exec<(Record<string, unknown> | null)[]>();
    const data = dataVacia() as unknown as Record<string, unknown[]>;
    COLECCIONES.forEach((c, i) => (data[c] = Object.values(filas[i] ?? {})));
    return data as unknown as Data;
  }
  async escribir({ puts, dels }: Escritura) {
    // Cada ítem se guarda por separado: dos personas editando a la vez no se pisan.
    const tx = this.r.multi();
    for (const c of COLECCIONES) {
      const nuevos = puts.filter((p) => p.col === c);
      if (nuevos.length) tx.hset(PRE + c, Object.fromEntries(nuevos.map((p) => [p.value.id, p.value])));
      const fuera = dels.filter((d) => d.col === c).map((d) => d.id);
      if (fuera.length) tx.hdel(PRE + c, ...fuera);
    }
    tx.incr(`${PRE}version`);
    const res = await tx.exec<unknown[]>();
    return Number(res.at(-1));
  }
  async reclamarSemilla() {
    return (await this.r.set(`${PRE}semilla`, 1, { nx: true })) === "OK";
  }
  async contar(clave: string, segundos: number) {
    const k = `${PRE}limite:${clave}`;
    const tx = this.r.multi();
    tx.set(k, 0, { ex: segundos, nx: true });
    tx.incr(k);
    const res = await tx.exec<unknown[]>();
    return Number(res[1]);
  }
}

/** Solo para desarrollo en el computador: en Vercel el disco se borra. */
class ArchivoStore implements Store {
  private ruta = path.join(process.cwd(), ".data", "db.json");
  private cola: Promise<unknown> = Promise.resolve();
  private limites = new Map<string, { n: number; fin: number }>();

  private enFila<T>(f: () => Promise<T>): Promise<T> {
    const r = this.cola.then(f, f);
    this.cola = r.catch(() => {});
    return r;
  }
  private async abrir(): Promise<{ version: number; sembrado: boolean; data: Data }> {
    try {
      return JSON.parse(await fs.readFile(this.ruta, "utf8"));
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
      return { version: 0, sembrado: false, data: dataVacia() };
    }
  }
  private async cerrar(db: unknown) {
    await fs.mkdir(path.dirname(this.ruta), { recursive: true });
    await fs.writeFile(`${this.ruta}.tmp`, JSON.stringify(db, null, 1));
    await fs.rename(`${this.ruta}.tmp`, this.ruta);
  }
  version() {
    return this.enFila(async () => (await this.abrir()).version);
  }
  leer() {
    return this.enFila(async () => (await this.abrir()).data);
  }
  escribir({ puts, dels }: Escritura) {
    return this.enFila(async () => {
      const db = await this.abrir();
      const data = db.data as unknown as Record<string, { id: string }[]>;
      for (const { col, id } of dels) data[col] = data[col]!.filter((f) => f.id !== id);
      for (const { col, value } of puts) {
        const i = data[col]!.findIndex((f) => f.id === value.id);
        if (i >= 0) data[col]![i] = value;
        else data[col]!.push(value);
      }
      db.version++;
      await this.cerrar(db);
      return db.version;
    });
  }
  reclamarSemilla() {
    return this.enFila(async () => {
      const db = await this.abrir();
      if (db.sembrado) return false;
      await this.cerrar({ ...db, sembrado: true });
      return true;
    });
  }
  async contar(clave: string, segundos: number) {
    const ahora = Date.now();
    const l = this.limites.get(clave);
    const act = l && l.fin > ahora ? l : { n: 0, fin: ahora + segundos * 1000 };
    act.n++;
    this.limites.set(clave, act);
    return act.n;
  }
}

function credenciales() {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? { url, token } : null;
}

/** Lo que falta configurar. En Vercel no se usa el disco: se perderían los datos sin aviso. */
export function configuracionFaltante(): string[] {
  const falta: string[] = [];
  if ((process.env.APP_PASSWORD ?? "").length < 8) falta.push("APP_PASSWORD");
  if (!credenciales() && process.env.VERCEL) falta.push("KV_REST_API_URL y KV_REST_API_TOKEN");
  return falta;
}

let instancia: Store | undefined;
export function store(): Store {
  if (instancia) return instancia;
  const c = credenciales();
  if (!c && process.env.VERCEL) throw new Error("Falta conectar la base de datos (Upstash Redis)");
  instancia = c ? new RedisStore(new Redis(c)) : new ArchivoStore();
  return instancia;
}

export async function leerTodo(): Promise<{ version: number; data: Data }> {
  const s = store();
  // La versión se lee antes: si alguien escribe entremedio, la próxima consulta lo detecta.
  let version = await s.version();
  let data = await s.leer();
  if (!data.settings.length && (await s.reclamarSemilla())) {
    data = semilla();
    const puts = COLECCIONES.flatMap((col) => data[col].map((value) => ({ col, value: { ...value } })));
    version = await s.escribir({ puts, dels: [] });
  }
  return { version, data };
}

export async function ejecutar(ops: OpGenerica[]): Promise<number> {
  const s = store();
  const { puts, dels } = aplicarOps(await s.leer(), ops);
  if (!puts.length && !dels.length) return s.version();
  return s.escribir({ puts, dels });
}
