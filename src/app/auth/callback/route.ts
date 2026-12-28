import type { NextRequest } from "next/server";
import { getViewer } from "@/features/auth/viewer";
import { destinationAfterSignIn } from "@/features/leagues/pending-invite";
import { safePath } from "@/lib/safe-path";
import { createClient } from "@/lib/supabase/server";

/** Qui torna chi entra con Google. L'indirizzo è relativo, così funziona dietro qualsiasi proxy. */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const code = params.get("code");
  let location = "/accedi?errore=google";

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const viewer = await getViewer();
      location = await destinationAfterSignIn(safePath(params.get("next")), Boolean(viewer?.displayName));
    }
  }

  return new Response(null, {
    status: 303,
    headers: { Location: location, "Cache-Control": "private, no-store" },
  });
}
