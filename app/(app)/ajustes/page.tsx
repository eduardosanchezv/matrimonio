"use client";
import { useState, type FormEvent } from "react";
import { useBoda } from "@/components/Provider";
import { Campo, descargar } from "@/components/ui";
import type { Settings } from "@/lib/types";
import { hoyCL } from "@/lib/util";

export default function Ajustes() {
  const { data, settings, cambiar } = useBoda();
  const [f, setF] = useState<Partial<Settings>>({});
  const v = { ...settings, ...f };
  const t = (k: keyof Settings, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <input value={String(v[k])} onChange={(e) => setF({ ...f, [k]: e.target.value })} {...extra} />
  );
  const guardar = (e: FormEvent) => {
    e.preventDefault();
    const value = { ...f };
    for (const k of ["ceremonyMap", "partyMap", "giftUrl"] as const) {
      const u = value[k]?.trim();
      if (u !== undefined) value[k] = u && !/^https?:\/\//.test(u) ? `https://${u}` : u;
    }
    if (cambiar([{ op: "update", col: "settings", id: "main", value }], { texto: "Guardado" })) setF({});
  };
  const salir = async () => {
    await fetch("/api/logout", { method: "POST" });
    window.location.assign("/login");
  };
  return (
    <>
      <h1>Ajustes</h1>
      <p className="bajada">Estos datos arman la invitación digital que reciben sus invitados.</p>
      <form className="formulario" onSubmit={guardar}>
        <fieldset><legend>Ustedes</legend>
          <Campo label="Nombre de la novia">{t("novia", { maxLength: 200 })}</Campo>
          <Campo label="Nombre del novio">{t("novio", { maxLength: 200 })}</Campo>
          <Campo label="Fecha">{t("date", { type: "date", required: true })}</Campo>
          <Campo label="Confirmar hasta" ayuda="Después de esta fecha el enlace ya no recibe respuestas">{t("rsvpDeadline", { type: "date" })}</Campo>
        </fieldset>
        <fieldset><legend>Ceremonia</legend>
          <Campo label="Iglesia" ayuda="Nombre y dirección">{t("ceremonyPlace", { maxLength: 200 })}</Campo>
          <Campo label="Hora">{t("ceremonyTime", { type: "time" })}</Campo>
          <Campo label="Enlace de Google Maps" ancho>{t("ceremonyMap", { inputMode: "url" })}</Campo>
        </fieldset>
        <fieldset><legend>Fiesta</legend>
          <Campo label="Centro de eventos" ayuda="Nombre y dirección">{t("partyPlace", { maxLength: 200 })}</Campo>
          <Campo label="Hora">{t("partyTime", { type: "time" })}</Campo>
          <Campo label="Enlace de Google Maps" ancho>{t("partyMap", { inputMode: "url" })}</Campo>
          <Campo label="Vestimenta" ayuda="Por ejemplo: formal, evitar blanco">{t("dressCode", { maxLength: 200 })}</Campo>
        </fieldset>
        <fieldset><legend>Invitación y regalos</legend>
          <Campo label="Mensaje para los invitados" ancho><textarea rows={3} maxLength={4000} value={v.inviteText} onChange={(e) => setF({ ...f, inviteText: e.target.value })} /></Campo>
          <Campo label="Enlace de su lista de novios" ayuda="Su página en milistadenovios.cl" ancho>{t("giftUrl", { inputMode: "url", placeholder: "https://milistadenovios.cl/…" })}</Campo>
          <Campo label="Texto sobre los regalos" ancho><textarea rows={2} maxLength={4000} placeholder="Su compañía es nuestro mejor regalo. Si quieren aportar a nuestros sueños, aquí está la lista." value={v.giftNote} onChange={(e) => setF({ ...f, giftNote: e.target.value })} /></Campo>
        </fieldset>
        <button className="btn grande" disabled={!Object.keys(f).length}>Guardar cambios</button>
      </form>
      <section>
        <h2>Respaldo y sesión</h2>
        <p className="meta">Descarguen una copia de todo de vez en cuando. Incluye datos de sus invitados: guárdenla en un lugar privado.</p>
        <div className="acciones">
          <button className="btn suave" onClick={() => descargar(`matrimonio-${hoyCL()}.json`, JSON.stringify(data, null, 2), "application/json")}>Descargar respaldo</button>
          <button className="btn suave" onClick={salir}>Cerrar sesión</button>
        </div>
      </section>
    </>
  );
}
