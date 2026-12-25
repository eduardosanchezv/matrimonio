import type { Data, Guest, Settings, Vendor } from "./types";

export const uid = () => crypto.randomUUID();

/** Fecha de hoy en Chile (YYYY-MM-DD), sin importar dónde corra el servidor. */
export function hoyCL(ahora = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Santiago",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(ahora);
}

export function diasEntre(desde: string, hasta: string): number {
  return Math.round((Date.parse(`${hasta}T00:00:00Z`) - Date.parse(`${desde}T00:00:00Z`)) / 86_400_000);
}

export function sumarDias(fecha: string, dias: number): string {
  return new Date(Date.parse(`${fecha}T00:00:00Z`) + dias * 86_400_000).toISOString().slice(0, 10);
}

const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("es-CL", { timeZone: "UTC", ...o });
const deFecha = (f: string) => new Date(`${f}T00:00:00Z`);
export const fechaCorta = (f: string) => (f ? fmt({ day: "numeric", month: "short" }).format(deFecha(f)) : "Sin fecha");
export const fechaLarga = (f: string) =>
  f ? fmt({ weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(deFecha(f)) : "";
export const mesLargo = (f: string) => fmt({ month: "long", year: "numeric" }).format(deFecha(f));

export const pesos = (n: number) => `$${Math.round(n).toLocaleString("es-CL")}`;

export function plural(n: number, uno: string, varios: string) {
  return `${n.toLocaleString("es-CL")} ${n === 1 ? uno : varios}`;
}

export function nombreNovios(s: Settings | undefined): string {
  const partes = [s?.novia, s?.novio].filter(Boolean);
  return partes.length ? partes.join(" y ") : "Nuestro matrimonio";
}

export const sinTildes = (t: string) =>
  t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/** Convierte "9 8765 4321" en "56987654321", el formato que pide WhatsApp. */
export function telefonoWhatsapp(tel: string): string {
  const d = tel.replace(/\D/g, "").replace(/^0+/, "");
  if (d.length === 9 && d.startsWith("9")) return `56${d}`;
  if (d.length === 8) return `569${d}`;
  return d;
}

export type InvitacionLeida = { name: string; phone: string; members: string[] };

/**
 * Lee una lista pegada, una invitación por línea:
 *   Familia Pérez: Juan, Ana, Pedro; 9 8765 4321
 *   Carla Soto y Diego Ruiz
 *   Tía Rosa
 */
export function leerListaInvitados(texto: string): InvitacionLeida[] {
  const salida: InvitacionLeida[] = [];
  for (const cruda of texto.split(/\r?\n/)) {
    const linea = cruda.replace(/^[\s\-•*]+|^\s*\d+[.)]\s+/g, "").trim();
    if (!linea) continue;
    const [principal = "", ...resto] = linea.split(/[;\t]/);
    const phone = resto.join(" ").trim();
    const corte = principal.indexOf(":");
    const name = (corte >= 0 ? principal.slice(0, corte) : principal).trim();
    const lista = corte >= 0 ? principal.slice(corte + 1) : principal;
    const members = lista
      .split(/,|\s+y\s+|\s+e\s+(?=I)|\s*&\s*|\s*\+\s*/)
      .map((m) => m.trim())
      .filter(Boolean);
    if (!name) continue;
    salida.push({ name: name.slice(0, 200), phone: phone.slice(0, 40), members: members.length ? members : [name] });
  }
  return salida;
}

export function resumenPlata(vendors: Vendor[]) {
  const vigentes = vendors.filter((v) => v.status !== "descartado");
  const comprometido = vigentes.reduce((s, v) => s + v.total, 0);
  const pagado = vigentes.reduce(
    (s, v) => s + (v.status === "pagado" ? Math.max(v.total, pagadoDe(v)) : pagadoDe(v)),
    0,
  );
  return { comprometido, pagado, porPagar: Math.max(0, comprometido - pagado) };
}
export const pagadoDe = (v: Vendor) => v.payments.filter((p) => p.paid).reduce((s, p) => s + p.amount, 0);

export function resumenInvitados(guests: Guest[]) {
  const de = (s: Guest["status"]) => guests.filter((g) => g.status === s).length;
  return { total: guests.length, si: de("si"), no: de("no"), pendiente: de("pendiente") };
}

export const ocupantes = (data: Data, tableId: string) =>
  data.guests.filter((g) => g.tableId === tableId && g.status !== "no");

/** CSV para Excel en español: separado por ";" y protegido contra fórmulas escritas por invitados. */
export function aCSV(filas: string[][]): string {
  const celda = (c: string) => {
    const seguro = /^[=+\-@\t\r]/.test(c) ? `'${c}` : c;
    return `"${seguro.replace(/"/g, '""')}"`;
  };
  return "\uFEFF" + filas.map((f) => f.map(celda).join(";")).join("\r\n");
}
