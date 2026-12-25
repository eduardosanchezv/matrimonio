# Nuestro matrimonio

App privada para organizar un matrimonio en Chile entre dos personas: checklist, invitados con confirmación en línea, mesas, proveedores y pagos, horario del día y un asistente con IA opcional.

## Publicar en Vercel

1. En [vercel.com/new](https://vercel.com/new), importa este repositorio. No cambies nada de la configuración de build.
2. En **Settings → Environment Variables**, agrega `APP_PASSWORD`: la clave que usarán los dos para entrar (mínimo 8 caracteres).
3. En **Storage**, crea una base **Upstash for Redis** y conéctala al proyecto. Las variables `KV_REST_API_URL` y `KV_REST_API_TOKEN` se agregan solas. No uses un prefijo personalizado.
4. Opcional, para la IA: crea una API key en [platform.claude.com](https://platform.claude.com) y agrégala como `ANTHROPIC_API_KEY`.
5. En **Deployments**, elige **Redeploy** para que tome las variables.

La primera vez que entren se crea el plan inicial. Si falta algo por configurar, la pantalla de entrada lo dice.

Al cambiar `APP_PASSWORD` se cierran todas las sesiones abiertas.

## Usar en el computador

```bash
npm install
cp .env.example .env.local   # y completa APP_PASSWORD
npm run dev
```

Sin base de datos configurada, guarda en `.data/db.json`. En Vercel eso no se permite, porque el disco se borra.

## Asistente con IA

- Usa Claude Opus 5.6 (`lib/ia.ts`). Sin `ANTHROPIC_API_KEY`, todo lo demás funciona igual.
- La clave vive en el servidor y nunca llega al navegador.
- La IA solo **propone**. Nada se guarda hasta que ustedes lo aprueban.
- Se le envían tareas, proveedores, montos y conteos. Para proponer mesas, también nombres, grupos, tipo y notas de los invitados. No se envían teléfonos ni enlaces de invitación.
- Si Claude rechaza una consulta por seguridad, la API reintenta con otro modelo de Claude (`fallbacks: "default"`).
- `AI_LIMITE_DIARIO` limita las consultas por día (60 por defecto).

## Cómo está hecho

| Ruta | Qué hay |
| --- | --- |
| `lib/types.ts` | Datos y validación |
| `lib/ops.ts` | Aplica los cambios; lo comparten navegador y servidor |
| `lib/store.ts` | Upstash Redis, o un archivo en desarrollo |
| `lib/seed.ts` | Checklist y horario inicial |
| `lib/alertas.ts` | Avisos automáticos, sin IA |
| `app/invitacion/[id]` | Invitación pública con confirmación |

```bash
npm test
```

```bash
npm run typecheck
```
