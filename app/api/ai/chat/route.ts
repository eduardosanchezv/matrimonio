import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { error, haySesion, sinSesion } from "@/lib/auth";
import { contexto, hayIA, INSTRUCCIONES, mensajeDeError, MODELO, pasaLimiteIA } from "@/lib/ia";
import { herramientaPropuesta, propuestaSchema, type Propuesta } from "@/lib/propuestas";
import { leerTodo } from "@/lib/store";

export const maxDuration = 300;

const cuerpoSchema = z.object({
  messages: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().min(1).max(12_000) }))
    .min(1)
    .max(40),
});

export type EventoChat =
  | { t: "texto"; v: string }
  | { t: "estado"; v: string }
  | { t: "propuesta"; v: Propuesta }
  | { t: "error"; v: string };

export async function POST(req: Request) {
  if (!(await haySesion())) return sinSesion();
  if (!hayIA()) return error("Falta configurar ANTHROPIC_API_KEY.", 503);
  const cuerpo = cuerpoSchema.safeParse(await req.json().catch(() => null));
  if (!cuerpo.success || cuerpo.data.messages.at(-1)?.role !== "user") return error("Mensaje inválido.", 400);
  if (await pasaLimiteIA()) return error("Llegaron al máximo de consultas a la IA por hoy.", 429);

  const { data } = await leerTodo();
  const client = new Anthropic();
  const messages: Anthropic.Beta.BetaMessageParam[] = [...cuerpo.data.messages];
  const enc = new TextEncoder();

  const salida = new ReadableStream<Uint8Array>({
    async start(ctrl) {
      const enviar = (e: EventoChat) => ctrl.enqueue(enc.encode(JSON.stringify(e) + "\n"));
      try {
        // Solo se repite si la búsqueda web pide continuar (pause_turn).
        for (let vuelta = 0; vuelta < 4; vuelta++) {
          const stream = client.beta.messages.stream(
            {
              model: MODELO,
              max_tokens: 32_000,
              betas: ["server-side-fallback-2026-07-01"],
              fallbacks: "default",
              output_config: { effort: "medium" },
              cache_control: { type: "ephemeral" },
              system: [
                { type: "text", text: INSTRUCCIONES },
                { type: "text", text: `<estado_del_plan>\n${contexto(data)}\n</estado_del_plan>` },
              ],
              tools: [
                herramientaPropuesta,
                {
                  type: "web_search_20260318",
                  name: "web_search",
                  max_uses: 5,
                  allowed_callers: ["direct"],
                  user_location: { type: "approximate", country: "CL", timezone: "America/Santiago" },
                },
              ],
              messages,
            },
            { signal: req.signal },
          );
          for await (const ev of stream) {
            if (ev.type === "content_block_start") {
              const b = ev.content_block;
              if (b.type === "server_tool_use") enviar({ t: "estado", v: "Buscando en la web…" });
              else if (b.type === "tool_use") enviar({ t: "estado", v: "Preparando la propuesta…" });
              else if (b.type === "thinking") enviar({ t: "estado", v: "Pensando…" });
            } else if (ev.type === "content_block_delta" && ev.delta.type === "text_delta") {
              enviar({ t: "texto", v: ev.delta.text });
            }
          }
          const final = await stream.finalMessage();

          if (final.stop_reason === "pause_turn") {
            messages.push({ role: "assistant", content: final.content });
            continue;
          }
          if (final.stop_reason === "tool_use") {
            // Si hubo cambio de modelo a mitad de camino, lo anterior al relevo no cuenta.
            const desde = final.content.map((b) => b.type as string).lastIndexOf("fallback") + 1;
            for (const b of final.content.slice(desde)) {
              if (b.type !== "tool_use" || b.name !== herramientaPropuesta.name) continue;
              const p = propuestaSchema.safeParse(b.input);
              if (p.success) enviar({ t: "propuesta", v: p.data });
              else enviar({ t: "error", v: "La propuesta llegó incompleta. Pídanla de nuevo." });
            }
          } else if (final.stop_reason === "refusal") {
            enviar({ t: "error", v: "Claude no pudo responder eso. Prueben con otra pregunta." });
          } else if (final.stop_reason !== "end_turn") {
            enviar({ t: "error", v: "La respuesta quedó cortada. Prueben con algo más acotado." });
          }
          return;
        }
        enviar({ t: "error", v: "La búsqueda tomó demasiado. Prueben con algo más acotado." });
      } catch (e) {
        if (req.signal.aborted) return;
        console.error("Error en el asistente", e);
        enviar({ t: "error", v: mensajeDeError(e) });
      } finally {
        try {
          ctrl.close();
        } catch {
          // El navegador ya cortó la conexión.
        }
      }
    },
  });
  return new Response(salida, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" } });
}
