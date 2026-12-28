"use server";

import type { AuthError } from "@supabase/supabase-js";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import type { FormState } from "@/components/form-state";
import { destinationAfterSignIn } from "@/features/leagues/pending-invite";
import { safePath, withNext } from "@/lib/safe-path";
import { createClient } from "@/lib/supabase/server";
import { it } from "@/messages/it";
import { emailSignInEnabled } from "./email-sign-in";
import { forgetPendingEmail, getPendingEmail, rememberPendingEmail } from "./pending-email";
import { parseCode, parseEmail } from "./validation";
import { getViewer } from "./viewer";

function sendError(error: AuthError): string {
  if (error.status === 429) return it.errors.tooMany;
  if (error.code === "email_address_invalid" || error.code === "email_address_not_authorized") {
    return it.errors.emailRefused;
  }
  console.error("Invio del codice non riuscito", error.code);
  return it.errors.generic;
}

async function sendCode(email: string): Promise<string | null> {
  if (!emailSignInEnabled()) return it.errors.generic;
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({ email });
  return error ? sendError(error) : null;
}

export async function requestCode(_: FormState, form: FormData): Promise<FormState> {
  const typed = String(form.get("email") ?? "");
  const email = parseEmail(typed);
  if (!email) return { error: it.errors.email, value: typed };

  const error = await sendCode(email);
  if (error) return { error, value: typed };

  await rememberPendingEmail(email);
  redirect(withNext("/accedi/codice", safePath(form.get("next"))));
}

export async function resendCode(): Promise<FormState> {
  const email = await getPendingEmail();
  if (!email) return { error: it.errors.codeEmailMissing };
  const error = await sendCode(email);
  return error ? { error } : { success: it.code.resent };
}

export async function verifyCode(_: FormState, form: FormData): Promise<FormState> {
  if (!emailSignInEnabled()) return { error: it.errors.generic };
  const token = parseCode(form.get("code"));
  if (!token) return { error: it.errors.codeFormat };
  const email = await getPendingEmail();
  if (!email) return { error: it.errors.codeEmailMissing };

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ email, token, type: "email" });
  if (error) {
    return { error: error.status === 429 ? it.errors.tooManyAttempts : it.errors.codeWrong };
  }

  await forgetPendingEmail();
  const viewer = await getViewer();
  redirect(await destinationAfterSignIn(safePath(form.get("next")), Boolean(viewer?.displayName)));
}

export async function signInWithGoogle(form: FormData) {
  const next = safePath(form.get("next"));
  // Next.js ha già controllato che Origin coincida con l'host; Supabase accetta solo indirizzi in elenco.
  const origin = (await headers()).get("origin");
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${origin}${withNext("/auth/callback", next)}` },
  });
  if (error || !data.url) redirect("/accedi?errore=google");
  redirect(data.url);
}

export async function signOut() {
  const supabase = await createClient();
  // Solo questo dispositivo: chi gioca anche dal computer resta dentro.
  await supabase.auth.signOut({ scope: "local" });
  redirect("/");
}
