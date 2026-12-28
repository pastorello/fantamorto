import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import { it } from "@/messages/it";
import "@/styles/tokens.css";
import "@/styles/globals.css";

const testo = localFont({
  src: "./fonts/Archivo.woff2",
  weight: "100 900",
  variable: "--font-testo",
  fallback: ["Helvetica Neue", "Arial", "sans-serif"],
});

const titoli = localFont({
  src: "./fonts/GrenzeGotisch.woff2",
  weight: "100 900",
  variable: "--font-titoli",
  // Senza "Bodoni 72": next/font non mette le virgolette, e il numero renderebbe non valido l'elenco.
  fallback: ["Georgia", "serif"],
});

export const metadata: Metadata = {
  title: { default: it.app.name, template: `%s · ${it.app.name}` },
  description: it.app.description,
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F4F2F5" },
    { media: "(prefers-color-scheme: dark)", color: "#16121A" },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="it" className={`${testo.variable} ${titoli.variable}`}>
      <body>{children}</body>
    </html>
  );
}
