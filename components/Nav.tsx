"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Copihue } from "./Copihue";

const I = (d: string) => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);
const RUTAS = [
  ["/", "Inicio", I("M4 11l8-7 8 7v9h-5v-6H9v6H4z")],
  ["/checklist", "Checklist", I("M4 6l2 2 3-3M4 13l2 2 3-3M4 20l2 2 3-3M13 7h7M13 14h7M13 21h7")],
  ["/invitados", "Invitados", I("M9 11a4 4 0 100-8 4 4 0 000 8zM2 21c0-4 3-6 7-6s7 2 7 6M16 3.5a4 4 0 010 7M18 15c2.500 .7 4 2.500 4 6")],
  ["/mesas", "Mesas", I("M12 17a5 5 0 100-10 5 5 0 000 10zM12 2v1M12 21v1M2 12h1M21 12h1M5 5l.7.7M18.300 18.300l.7.7M5 19l.7-.7M18.300 5.700l.7-.7")],
  ["/proveedores", "Proveedores y plata", I("M3 7h18v12H3zM3 11h18M7 15h4")],
  ["/dia-d", "Día D", I("M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3 2")],
  ["/asistente", "Asistente", I("M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2zM19 17v4M17 19h4")],
  ["/ajustes", "Ajustes", I("M4 7h10M18 7h2M4 17h2M10 17h10M16 9a2 2 0 100-4 2 2 0 000 4zM8 19a2 2 0 100-4 2 2 0 000 4z")],
] as const;

export function Nav() {
  const ruta = usePathname();
  const [mas, setMas] = useState(false);
  const enlace = ([href, nombre, icono]: (typeof RUTAS)[number]) => (
    <Link key={href} href={href} aria-current={ruta === href ? "page" : undefined} onClick={() => setMas(false)}>
      {icono}
      <span>{nombre}</span>
    </Link>
  );
  const enMas = RUTAS.slice(4).some(([h]) => h === ruta);
  return (
    <>
      <nav className="lateral" aria-label="Secciones">
        <div className="marca">
          <Copihue size={22} />
          <span>Nuestro matrimonio</span>
        </div>
        {RUTAS.map(enlace)}
      </nav>
      {mas && <button className="velo" aria-label="Cerrar menú" onClick={() => setMas(false)} />}
      {mas && (
        <div className="menu-mas" id="menu-mas">
          {RUTAS.slice(4).map(enlace)}
        </div>
      )}
      <nav className="inferior" aria-label="Secciones">
        {RUTAS.slice(0, 4).map(enlace)}
        <button aria-expanded={mas} aria-controls="menu-mas" className={enMas ? "activo" : ""} onClick={() => setMas(!mas)}>
          {I("M5 12h.01M12 12h.01M19 12h.01")}
          <span>Más</span>
        </button>
      </nav>
    </>
  );
}
