import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "@fontsource-variable/figtree";
import "@fontsource/gloock";
import "./globals.css";

export const metadata: Metadata = {
  title: "Nuestro matrimonio",
  description: "Todo lo que falta, en un solo lugar.",
  robots: { index: false, follow: false },
};
export const viewport: Viewport = { themeColor: "#12402f", viewportFit: "cover" };

export default function Raiz({ children }: { children: ReactNode }) {
  return (
    <html lang="es-CL">
      <body>{children}</body>
    </html>
  );
}
