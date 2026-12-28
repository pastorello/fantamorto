import "server-only";
import { cookies } from "next/headers";
import { withNext } from "@/lib/safe-path";
import { createClient } from "@/lib/supabase/server";
import { sessionCookieOptions } from "@/lib/supabase/env";
import { parseInviteCode } from "./invite-code";

// Chi tocca «Entra nella lega» senza avere un account lo crea e poi arriva subito nella lega.
// Il cookie ricorda quel tocco: aprire un link, da solo, non fa mai entrare nessuno.
const NAME = "invito";

export const invitePath = (code: string) => `/invito/${code}`;

export async function rememberInvite(code: string) {
  (await cookies()).set(NAME, code, { ...sessionCookieOptions, maxAge: 60 * 60 });
}

/** Restituisce dove andare: la lega, oppure l'invito se nel frattempo il codice non vale più. */
export async function joinWithCode(code: string): Promise<string> {
  const supabase = await createClient();
  const { data: league, error } = await supabase.rpc("join_league", { p_code: code });
  if (error) throw new Error(`Ingresso nella lega non riuscito: ${error.code}`);
  return league ? `/leghe/${league}` : invitePath(code);
}

/** La pagina che aspetta chi è appena entrato, o ha appena scelto il nome. */
export async function destinationAfterSignIn(next: string, hasName: boolean): Promise<string> {
  const store = await cookies();
  const code = parseInviteCode(store.get(NAME)?.value);
  if (!code || next !== invitePath(code)) return next;
  if (!hasName) return withNext("/nome", next);
  store.delete(NAME);
  return joinWithCode(code);
}
