import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database } from "./database.types";
import { sessionCookieOptions, supabaseEnv } from "./env";

/** Client con i permessi di chi fa la richiesta. Se ne crea uno nuovo ogni volta. */
export async function createClient() {
  const store = await cookies();
  const { url, key } = supabaseEnv();
  return createServerClient<Database>(url, key, {
    cookieOptions: sessionCookieOptions,
    cookies: {
      getAll: () => store.getAll(),
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) store.set(name, value, options);
        } catch {
          // Durante il disegno di una pagina i cookie non si possono scrivere:
          // la sessione l'ha già rinnovata proxy.ts.
        }
      },
    },
  });
}
