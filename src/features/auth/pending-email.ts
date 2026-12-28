import "server-only";
import { cookies } from "next/headers";
import { sessionCookieOptions } from "@/lib/supabase/env";
import { parseEmail } from "./validation";

// L'email in attesa del codice sta in un cookie, così non finisce negli indirizzi e nei log.
const NAME = "accesso-email";

export async function rememberPendingEmail(email: string) {
  (await cookies()).set(NAME, email, { ...sessionCookieOptions, maxAge: 60 * 60 });
}

export async function getPendingEmail(): Promise<string | null> {
  return parseEmail((await cookies()).get(NAME)?.value);
}

export async function forgetPendingEmail() {
  (await cookies()).delete(NAME);
}
