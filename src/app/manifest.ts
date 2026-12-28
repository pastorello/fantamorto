import type { MetadataRoute } from "next";
import { it } from "@/messages/it";
import icon192 from "./icons/192.png";
import icon512 from "./icons/512.png";

/** Nome e icona quando si aggiunge l'app alla schermata del telefono. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: it.app.name,
    short_name: it.app.name,
    description: it.app.description,
    lang: "it",
    start_url: "/",
    display: "browser",
    background_color: "#F4F2F5",
    theme_color: "#F4F2F5",
    icons: [
      { src: icon192.src, sizes: "192x192", type: "image/png", purpose: "any" },
      { src: icon512.src, sizes: "512x512", type: "image/png", purpose: "any" },
      { src: icon512.src, sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
