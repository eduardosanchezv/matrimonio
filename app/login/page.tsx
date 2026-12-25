import { redirect } from "next/navigation";
import { Guirnalda } from "@/components/Copihue";
import { haySesion } from "@/lib/auth";
import { configuracionFaltante } from "@/lib/store";
import { FormLogin } from "./FormLogin";

export const dynamic = "force-dynamic";

export default async function Login() {
  const falta = configuracionFaltante();
  if (!falta.length && (await haySesion())) redirect("/");
  return (
    <main className="entrada">
      <div className="entrada-caja">
        <Guirnalda />
        <h1>Nuestro matrimonio</h1>
        {falta.length ? (
          <div>
            <p>Falta un paso para partir. Agreguen en la configuración del proyecto:</p>
            <ul>
              {falta.map((f) => (
                <li key={f}>
                  <code>{f}</code>
                </li>
              ))}
            </ul>
            <p>Luego vuelvan a publicar. El detalle está en el README.</p>
          </div>
        ) : (
          <FormLogin />
        )}
      </div>
    </main>
  );
}
