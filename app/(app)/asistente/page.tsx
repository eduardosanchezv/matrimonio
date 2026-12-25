"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useBoda } from "@/components/Provider";
import type { EventoChat } from "@/app/api/ai/chat/route";
import { opsDeCambio, type Cambio, type Propuesta } from "@/lib/propuestas";
import type { Data } from "@/lib/types";
import { fechaCorta, pesos, plural } from "@/lib/util";

type Msg = { role: "user" | "assistant"; texto: string; propuesta?: Propuesta; resuelto?: string; error?: string };
const CLAVE = "asistente-v1";
const REVISION = "Revisa todo nuestro plan y dinos qué nos falta o qué se nos puede estar pasando, partiendo por lo más urgente. Propón las tareas que falten.";
const IDEAS = [
  ["¿Qué nos falta?", REVISION],
  ["Buscar robots LED", "Busca empresas que arrienden robots LED para matrimonios en Chile y dime qué debo preguntar antes de reservar."],
  ["Textos para la lista de novios", "Propón 12 deseos con montos en pesos para nuestra lista en milistadenovios.cl, con textos simpáticos. Mezcla aportes chicos, medianos y grandes."],
  ["Texto de la invitación", "Escribe 3 versiones del texto para nuestra invitación: una clásica, una cercana y una con humor."],
] as const;

export default function Pagina() {
  return (
    <Suspense>
      <Asistente />
    </Suspense>
  );
}

/** Muestra **negrita** y enlaces sin insertar HTML de la respuesta. */
function Texto({ children }: { children: string }) {
  const partes = children.split(/(\*\*[^*\n]+\*\*|\[[^\]\n]+\]\(https?:\/\/[^\s)]+\)|https?:\/\/[^\s)<>]+)/g);
  return (
    <div className="prosa">
      {partes.map((p, i): ReactNode => {
        if (p.startsWith("**") && p.endsWith("**") && p.length > 4) return <strong key={i}>{p.slice(2, -2)}</strong>;
        const md = /^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/.exec(p);
        const url = md?.[2] ?? (/^https?:\/\//.test(p) ? p : "");
        if (url) return <a key={i} href={url} target="_blank" rel="noreferrer">{md?.[1] ?? new URL(url).hostname}</a>;
        return p;
      })}
    </div>
  );
}

function describir(c: Cambio, data: Data): { titulo: string; detalle: string } {
  const previo = [...data.tasks, ...data.moments].find((x) => x.id === c.id)?.title ?? data.vendors.find((x) => x.id === c.id)?.name;
  const verbo = { crear: "Agregar", editar: "Cambiar", eliminar: "Eliminar" }[c.accion];
  const detalle = [
    c.tipo === "tarea" ? c.fecha && fechaCorta(c.fecha) : c.hora,
    c.accion !== "eliminar" && c.categoria,
    c.accion === "editar" && c.titulo && c.titulo !== previo && `nuevo nombre: ${c.titulo}`,
    c.accion === "editar" && c.estado.replace(/_/g, " "),
    c.monto > 0 && pesos(c.monto),
    c.integrantes.join(", "),
    c.accion !== "eliminar" && c.notas,
  ];
  return { titulo: `${verbo}: ${previo ?? c.titulo}`, detalle: detalle.filter(Boolean).join(" · ") };
}

function Asistente() {
  const { data, hayIA, cambiar } = useBoda();
  const params = useSearchParams();
  const router = useRouter();
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [texto, setTexto] = useState("");
  const [estado, setEstado] = useState("");
  const corte = useRef<AbortController | null>(null);
  const fin = useRef<HTMLDivElement>(null);
  const partio = useRef(false);

  const enviar = async (contenido: string, previos: Msg[] = msgs) => {
    if (!contenido.trim() || corte.current) return;
    const historia: Msg[] = [...previos, { role: "user", texto: contenido.trim() }];
    let resp: Msg = { role: "assistant", texto: "" };
    const pintar = (c: Partial<Msg>) => {
      resp = { ...resp, ...c };
      setMsgs([...historia, resp]);
    };
    setTexto("");
    setEstado("Leyendo su plan…");
    pintar({});
    const ctrl = new AbortController();
    corte.current = ctrl;
    try {
      const paraApi = historia
        .map((m) => ({
          role: m.role,
          content: [
            m.texto,
            m.propuesta && `${m.propuesta.mensaje}\n[Propuse: ${m.propuesta.cambios.map((c) => `${c.accion} ${c.tipo} "${c.titulo || c.id}"`).join("; ")}. ${m.resuelto ?? "Aún no deciden."}]`,
          ].filter(Boolean).join("\n\n").slice(0, 12_000),
        }))
        .filter((m) => m.content)
        .slice(-20);
      while (paraApi[0]?.role === "assistant") paraApi.shift();
      const r = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: paraApi }),
        signal: ctrl.signal,
      });
      if (!r.ok || !r.body) throw new Error(((await r.json().catch(() => ({}))) as { error?: string }).error);
      const lector = r.body.pipeThrough(new TextDecoderStream()).getReader();
      let resto = "";
      for (;;) {
        const { done, value } = await lector.read();
        resto += value ?? "";
        const lineas = resto.split("\n");
        resto = lineas.pop() ?? "";
        for (const l of lineas) {
          const e = JSON.parse(l) as EventoChat;
          if (e.t === "texto") {
            setEstado("");
            pintar({ texto: resp.texto + e.v });
          } else if (e.t === "estado") setEstado(e.v);
          else if (e.t === "propuesta") pintar({ propuesta: e.v });
          else pintar({ error: e.v });
        }
        if (done) break;
      }
      if (!resp.texto && !resp.propuesta && !resp.error) pintar({ error: "No llegó respuesta. Prueben de nuevo." });
    } catch (e) {
      if (ctrl.signal.aborted) pintar({ error: "Detenido." });
      else pintar({ error: (e instanceof Error && !(e instanceof TypeError) && e.message) || "Se cortó la conexión. Prueben de nuevo." });
    } finally {
      corte.current = null;
      setEstado("");
    }
  };

  useEffect(() => {
    if (partio.current) return;
    partio.current = true;
    let previos: Msg[] = [];
    try {
      previos = JSON.parse(localStorage.getItem(CLAVE) ?? "[]") as Msg[];
    } catch {
      // Conversación guardada ilegible: se parte de cero.
    }
    setMsgs(previos);
    if (params.get("revisar") && hayIA) {
      router.replace("/asistente");
      void enviar(REVISION, previos);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (msgs.length && !estado && !corte.current) localStorage.setItem(CLAVE, JSON.stringify(msgs.slice(-40)));
  }, [msgs, estado]);
  useEffect(() => {
    if (msgs.length) fin.current?.scrollIntoView({ block: "end" });
  }, [msgs.length, estado]);

  if (!hayIA) {
    return (
      <>
        <h1>Asistente</h1>
        <div className="vacio">
          <strong>El asistente está apagado</strong>
          <p>Para usarlo, agreguen <code>ANTHROPIC_API_KEY</code> en Vercel y vuelvan a publicar. La clave queda en el servidor y nunca llega al navegador. Todo lo demás funciona sin ella.</p>
        </div>
      </>
    );
  }
  return (
    <div className="chat">
      <div className="titulo-fila">
        <h1>Asistente</h1>
        {msgs.length > 0 && !estado && <button className="enlace" onClick={() => { setMsgs([]); localStorage.removeItem(CLAVE); }}>Empezar de nuevo</button>}
      </div>
      {!msgs.length && (
        <>
          <p className="bajada">Claude conoce su checklist, proveedores, plata y avance de invitados. Puede proponer cambios, y ustedes eligen cuáles aplicar.</p>
          <div className="ideas">
            {IDEAS.map(([n, t]) => <button key={n} className="btn suave" onClick={() => enviar(t)}>{n}</button>)}
          </div>
        </>
      )}
      <ol className="mensajes">
        {msgs.map((m, i) => (
          <li key={i} className={m.role}>
            {m.texto && <Texto>{m.texto}</Texto>}
            {m.propuesta && (
              <>
                {m.propuesta.mensaje && <Texto>{m.propuesta.mensaje}</Texto>}
                <TarjetaPropuesta
                  propuesta={m.propuesta}
                  resuelto={m.resuelto}
                  data={data}
                  resolver={(elegidos) => {
                    const ops = elegidos.flatMap((c) => opsDeCambio(c, data));
                    if (!cambiar(ops)) return;
                    const n = elegidos.filter((c) => opsDeCambio(c, data).length).length;
                    setMsgs(msgs.map((x, j) => (j === i ? { ...x, resuelto: n ? `Aplicaron ${plural(n, "cambio", "cambios")} de ${m.propuesta!.cambios.length}.` : "No aplicaron cambios." } : x)));
                  }}
                />
              </>
            )}
            {m.error && <p className="error" role="alert">{m.error}</p>}
          </li>
        ))}
      </ol>
      {estado && <p className="pensando" role="status">{estado}</p>}
      <div ref={fin} />
      <form className="escribir" onSubmit={(e: FormEvent) => { e.preventDefault(); void enviar(texto); }}>
        <textarea
          rows={1}
          aria-label="Mensaje"
          placeholder="Pregunten o pidan algo"
          maxLength={8000}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              void enviar(texto);
            }
          }}
        />
        {corte.current ? <button type="button" className="btn suave" onClick={() => corte.current?.abort()}>Detener</button> : <button className="btn" disabled={!texto.trim()}>Enviar</button>}
      </form>
    </div>
  );
}

function TarjetaPropuesta(p: { propuesta: Propuesta; resuelto?: string; data: Data; resolver: (c: Cambio[]) => void }) {
  const { cambios } = p.propuesta;
  // Lo que borra algo parte desmarcado: hay que elegirlo a propósito.
  const [marcados, setMarcados] = useState(() => cambios.map((c) => c.accion !== "eliminar"));
  if (p.resuelto) return <p className="meta">{p.resuelto}</p>;
  const n = marcados.filter(Boolean).length;
  return (
    <div className="propuesta">
      <ul>
        {cambios.map((c, i) => {
          const d = describir(c, p.data);
          return (
            <li key={i}>
              <label className="check">
                <input type="checkbox" checked={marcados[i]} onChange={() => setMarcados(marcados.map((x, j) => (j === i ? !x : x)))} />
                <span><strong>{d.titulo}</strong>{d.detalle && <small>{d.detalle}</small>}</span>
              </label>
            </li>
          );
        })}
      </ul>
      <div className="acciones">
        <button className="btn chico" disabled={!n} onClick={() => p.resolver(cambios.filter((_, i) => marcados[i]))}>Aplicar {n}</button>
        <button className="btn chico suave" onClick={() => p.resolver([])}>Descartar</button>
      </div>
    </div>
  );
}
