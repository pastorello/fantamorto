import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { withNext } from "@/lib/safe-path";
import { createClient } from "@/lib/supabase/server";

export type Viewer = { id: string; email: string | null; displayName: string | null };

/** Chi sta guardando la pagina, o null. L'identità è verificata, non solo letta dal cookie. */
export const getViewer = cache(async (): Promise<Viewer | null> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data) return null;

  const { sub: id, email } = data.claims;
  const { data: profile, error } = await supabase
    .from("profiles")
    .select("display_name")
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`Lettura del profilo non riuscita: ${error.code}`);

  return { id, email: email ?? null, displayName: profile?.display_name ?? null };
});

/** Per le pagine riservate: chi non è entrato va all'accesso, chi non ha un nome lo sceglie. */
export async function requirePlayer(path: string): Promise<Viewer & { displayName: string }> {
  const viewer = await getViewer();
  if (!viewer) redirect(withNext("/accedi", path));
  if (!viewer.displayName) redirect(withNext("/nome", path));
  return { ...viewer, displayName: viewer.displayName };
}
