import type { Metadata } from "next";
import { Guirnalda } from "@/components/Copihue";
import { leerTodo } from "@/lib/store";
import { fechaLarga, hoyCL, nombreNovios } from "@/lib/util";
import { Confirmar } from "./Confirmar";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ id: string }> };

export async function generateMetadata(): Promise<Metadata> {
  const { data } = await leerTodo();
  const s = data.settings[0]!;
  const title = `${nombreNovios(s)}: están invitados`;
  return { title, description: fechaLarga(s.date), openGraph: { title, description: fechaLarga(s.date) } };
}

export default async function Invitacion({ params }: Props) {
  const { id } = await params;
  const { data } = await leerTodo();
  const inv = data.invitations.find((i) => i.id === id);
  const s = data.settings[0]!;
  if (!inv) {
    return (
      <main className="invitacion">
        <article><Guirnalda /><h1>No encontramos esta invitación</h1><p>Pídanles a los novios que envíen el enlace de nuevo.</p></article>
      </main>
    );
  }
  // Al navegador solo llegan los datos de esta invitación, nunca notas ni mesas.
  const gente = data.guests
    .filter((g) => g.invitationId === id)
    .sort((a, b) => a.name.localeCompare(b.name, "es"))
    .map(({ id, name, status, diet }) => ({ id, name, status, diet }));
  const dia = s.date.replace(/-/g, "");
  const siguiente = new Date(Date.parse(`${s.date}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10).replace(/-/g, "");
  const calendario = `https://calendar.google.com/calendar/render?${new URLSearchParams({
    action: "TEMPLATE",
    text: `Matrimonio ${nombreNovios(s)}`,
    dates: `${dia}/${siguiente}`,
    location: s.ceremonyPlace || s.partyPlace,
  })}`;
  const lugar = (titulo: string, hora: string, donde: string, mapa: string) =>
    donde || hora ? (
      <section>
        <h2>{titulo}</h2>
        {hora && <p className="hora">{hora} h</p>}
        <p>{donde}</p>
        {mapa && <a href={mapa} target="_blank" rel="noreferrer">Cómo llegar</a>}
      </section>
    ) : null;
  return (
    <main className="invitacion">
      <article>
        <Guirnalda />
        <p className="para">{inv.name}</p>
        <h1>{nombreNovios(s)}</h1>
        {s.inviteText && <p className="mensaje">{s.inviteText}</p>}
        <p className="fecha">{fechaLarga(s.date)}</p>
        <a href={calendario} target="_blank" rel="noreferrer">Agregar al calendario</a>
        <div className="lugares">
          {lugar("Ceremonia", s.ceremonyTime, s.ceremonyPlace, s.ceremonyMap)}
          {lugar("Fiesta", s.partyTime, s.partyPlace, s.partyMap)}
        </div>
        {s.dressCode && <section><h2>Vestimenta</h2><p>{s.dressCode}</p></section>}
        <Confirmar
          id={id}
          gente={gente}
          song={inv.song}
          message={inv.message}
          respondio={Boolean(inv.respondedAt)}
          cerrado={Boolean(s.rsvpDeadline) && hoyCL() > s.rsvpDeadline}
          plazo={s.rsvpDeadline ? fechaLarga(s.rsvpDeadline) : ""}
        />
        {(s.giftUrl || s.giftNote) && (
          <section>
            <h2>Regalos</h2>
            {s.giftNote && <p>{s.giftNote}</p>}
            {s.giftUrl && <a className="btn suave" href={s.giftUrl} target="_blank" rel="noreferrer">Ver la lista de novios</a>}
          </section>
        )}
      </article>
    </main>
  );
}
