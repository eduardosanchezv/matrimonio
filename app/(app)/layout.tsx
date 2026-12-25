import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { Nav } from "@/components/Nav";
import { Provider } from "@/components/Provider";
import { haySesion } from "@/lib/auth";
import { hayIA } from "@/lib/ia";
import { leerTodo } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: ReactNode }) {
  if (!(await haySesion())) redirect("/login");
  return (
    <Provider inicial={await leerTodo()} hayIA={hayIA()}>
      <Nav />
      <main className="pagina">{children}</main>
    </Provider>
  );
}
