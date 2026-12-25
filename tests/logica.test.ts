import { describe, expect, it } from "vitest";
import { revisar } from "@/lib/alertas";
import { opsDePlan } from "@/lib/mesas";
import { aplicarOps } from "@/lib/ops";
import { opsDeCambio, type Cambio } from "@/lib/propuestas";
import { opsDeRsvp } from "@/lib/rsvp";
import { semilla } from "@/lib/seed";
import { schemas, type Coleccion, type Data, type Op } from "@/lib/types";
import { aCSV, diasEntre, hoyCL, leerListaInvitados, resumenPlata, telefonoWhatsapp } from "@/lib/util";

const inv = (id: string) => ({ id, name: `Familia ${id}`, side: "ambos" as const, phone: "", sent: false, paper: false, respondedAt: "", message: "", song: "", notes: "" });
const guest = (id: string, invitationId: string, extra = {}) => ({ id, invitationId, name: id, kind: "adulto" as const, status: "pendiente" as const, diet: "", tableId: "", ...extra });
const con = (ops: Op[], base = semilla()): Data => aplicarOps(base, ops).data;
const conInvitados = () =>
  con([
    { op: "create", col: "tables", value: { id: "m1", name: "Mesa 1", capacity: 2 } },
    { op: "create", col: "invitations", value: inv("a") },
    { op: "create", col: "invitations", value: inv("b") },
    { op: "create", col: "guests", value: guest("a1", "a", { tableId: "m1", status: "si" }) },
    { op: "create", col: "guests", value: guest("a2", "a") },
    { op: "create", col: "guests", value: guest("b1", "b") },
  ]);

describe("plan inicial", () => {
  it("cumple los esquemas y no repite ids", () => {
    const d = semilla();
    for (const c of Object.keys(schemas) as Coleccion[]) {
      for (const f of d[c]) schemas[c].parse(f);
      expect(new Set(d[c].map((f) => f.id)).size).toBe(d[c].length);
    }
  });
  it("trae listo lo que ya resolvieron", () => {
    expect(semilla().tasks.filter((t) => t.status === "listo")).toHaveLength(5);
  });
});

describe("cambios", () => {
  it("una edición parcial conserva el resto de los campos", () => {
    const d = con([{ op: "update", col: "guests", id: "a1", value: { diet: "vegana" } }], conInvitados());
    expect(d.guests.find((g) => g.id === "a1")).toMatchObject({ diet: "vegana", tableId: "m1", status: "si" });
  });
  it("no revive algo que la otra persona borró", () => {
    const r = aplicarOps(semilla(), [{ op: "update", col: "tasks", id: "no-existe", value: { title: "x" } }]);
    expect(r.puts).toHaveLength(0);
  });
  it("borrar una invitación borra a sus personas, y borrar una mesa solo las desocupa", () => {
    const sinA = con([{ op: "delete", col: "invitations", id: "a" }], conInvitados());
    expect(sinA.guests.map((g) => g.id)).toEqual(["b1"]);
    const sinMesa = con([{ op: "delete", col: "tables", id: "m1" }], conInvitados());
    expect(sinMesa.guests).toHaveLength(3);
    expect(sinMesa.guests.every((g) => g.tableId === "")).toBe(true);
  });
  it("rechaza datos inválidos y enlaces peligrosos", () => {
    expect(() => aplicarOps(semilla(), [{ op: "update", col: "tasks", id: "t1", value: { title: " " } }])).toThrow();
    expect(() => aplicarOps(semilla(), [{ op: "update", col: "settings", id: "main", value: { giftUrl: "javascript:alert(1)" } }])).toThrow();
  });
});

describe("confirmación de invitados", () => {
  const r = (id: string, g: string, status: "si" | "no" = "si") => ({ id, guests: [{ id: g, status, diet: "" }], song: "", message: "" });
  const antes = new Date("2027-08-20T23:00:00-04:00");
  it("acepta hasta el último día del plazo en hora de Chile", () => {
    expect(opsDeRsvp(conInvitados(), r("a", "a2"), antes)).toHaveProperty("ops");
    expect(opsDeRsvp(conInvitados(), r("a", "a2"), new Date("2027-08-21T12:00:00Z"))).toMatchObject({ status: 403 });
  });
  it("no permite responder por personas de otra invitación", () => {
    expect(opsDeRsvp(conInvitados(), r("a", "b1"), antes)).toMatchObject({ status: 400 });
    expect(opsDeRsvp(conInvitados(), r("zzz", "a1"), antes)).toMatchObject({ status: 404 });
  });
  it("quien no va libera su puesto", () => {
    const res = opsDeRsvp(conInvitados(), r("a", "a1", "no"), antes);
    if (!("ops" in res)) throw new Error("debía aceptar");
    expect(aplicarOps(conInvitados(), res.ops).data.guests.find((g) => g.id === "a1")).toMatchObject({ status: "no", tableId: "" });
  });
});

describe("mesas propuestas por la IA", () => {
  it("ignora códigos inventados, repetidos y lo que no cabe", () => {
    const { ops, sinLugar } = opsDePlan(
      { asignaciones: [{ mesa: "m1", personas: ["p1", "p1", "p9", "p2"] }, { mesa: "m7", personas: ["p2"] }], explicacion: "" },
      conInvitados(),
      new Map([["m1", "m1"]]),
      new Map([["p1", "a2"], ["p2", "b1"]]),
    );
    expect(ops).toEqual([{ op: "update", col: "guests", id: "a2", value: { tableId: "m1" } }]); // queda 1 puesto
    expect(sinLugar).toBe(1);
  });
});

describe("propuestas de la IA", () => {
  const base: Cambio = { accion: "crear", tipo: "tarea", id: "", titulo: "", categoria: "", fecha: "", hora: "", responsable: "", estado: "", monto: 0, notas: "", integrantes: [] };
  it("al editar solo toca lo que viene con valor", () => {
    expect(opsDeCambio({ ...base, accion: "editar", id: "t6", fecha: "2027-02-01", estado: "inventado" }, semilla())).toEqual([
      { op: "update", col: "tasks", id: "t6", value: { due: "2027-02-01" } },
    ]);
  });
  it("crea invitaciones con sus personas y descarta ids falsos", () => {
    const ops = opsDeCambio({ ...base, tipo: "invitacion", titulo: "Familia Soto", integrantes: ["Ana", "Luis"] }, semilla());
    expect(con(ops).guests.map((g) => g.name)).toEqual(["Ana", "Luis"]);
    expect(opsDeCambio({ ...base, accion: "eliminar", id: "falso" }, semilla())).toEqual([]);
  });
});

describe("alertas", () => {
  const ids = (d: Data, hoy: string) => revisar(d, hoy).map((a) => a.id);
  it("avisa atrasos, pagos cercanos y mesas sobrepasadas", () => {
    let d = conInvitados();
    d = con([
      { op: "update", col: "guests", id: "a2", value: { tableId: "m1" } },
      { op: "update", col: "guests", id: "b1", value: { tableId: "m1" } },
      { op: "update", col: "vendors", id: "v1", value: { total: 1000, payments: [{ id: "p", label: "Saldo", amount: 500, due: "2027-02-05", paid: false }] } },
    ], d);
    expect(ids(d, "2027-02-01")).toEqual(expect.arrayContaining(["vencidas", "pago-p", "mesa-m1"]));
    expect(ids(semilla(), "2026-12-25")).not.toContain("vencidas");
  });
  it("el plan inicial ya cubre lo esencial, y avisa si se borra", () => {
    expect(ids(semilla(), "2026-12-25")).not.toContain("ausentes");
    expect(ids({ ...semilla(), tasks: [], vendors: [] }, "2026-12-25")).toContain("ausentes");
  });
});

describe("utilidades", () => {
  it("lee listas pegadas", () => {
    expect(leerListaInvitados("- Familia Pérez: Juan, Ana y Pedro; 9 8765 4321\n\n2. Carla Soto y Diego Ruiz\nTía Rosa")).toEqual([
      { name: "Familia Pérez", phone: "9 8765 4321", members: ["Juan", "Ana", "Pedro"] },
      { name: "Carla Soto y Diego Ruiz", phone: "", members: ["Carla Soto", "Diego Ruiz"] },
      { name: "Tía Rosa", phone: "", members: ["Tía Rosa"] },
    ]);
  });
  it("fechas en hora de Chile", () => {
    expect(hoyCL(new Date("2027-01-01T01:00:00Z"))).toBe("2026-12-31");
    expect(diasEntre("2026-12-25", "2027-09-25")).toBe(274);
  });
  it("teléfonos chilenos para WhatsApp", () => {
    expect(telefonoWhatsapp("9 8765 4321")).toBe("56987654321");
    expect(telefonoWhatsapp("+56 9 8765 4321")).toBe("56987654321");
  });
  it("neutraliza fórmulas en la planilla", () => {
    expect(aCSV([["=1+1", 'a"b']])).toBe('\uFEFF"\'=1+1";"a""b"');
  });
  it("suma pagos sin contar descartados", () => {
    const v = semilla().vendors[0]!;
    const pago = { id: "p", label: "", amount: 300, due: "", paid: true };
    expect(resumenPlata([{ ...v, total: 1000, payments: [pago] }, { ...v, total: 5000, status: "descartado" }])).toEqual({ comprometido: 1000, pagado: 300, porPagar: 700 });
  });
});
