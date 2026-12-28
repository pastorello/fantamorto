"use server";

import { refresh, revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { FormState } from "@/components/form-state";
import { getViewer, requirePlayer } from "@/features/auth/viewer";
import { explain } from "@/features/leagues/explain";
import { destinationAfterSignIn } from "@/features/leagues/pending-invite";
import { safePath } from "@/lib/safe-path";
import { createClient } from "@/lib/supabase/server";
import { it } from "@/messages/it";
import { parseDisplayName } from "./validation";

async function saveName(form: FormData): Promise<FormState> {
  const viewer = await getViewer();
  if (!viewer) redirect("/accedi");

  const typed = String(form.get("name") ?? "");
  const name = parseDisplayName(typed);
  if (!name) return { error: it.errors.nameLength, value: typed };

  const profiles = (await createClient()).from("profiles");
  const { error } = viewer.displayName
    ? await profiles.update({ display_name: name }).eq("id", viewer.id)
    : await profiles.insert({ id: viewer.id, display_name: name });
  if (error) {
    console.error("Salvataggio del nome non riuscito", error.code);
    return { error: it.errors.generic, value: typed };
  }
  return { success: it.profile.saved, value: name };
}

export async function chooseName(_: FormState, form: FormData): Promise<FormState> {
  const state = await saveName(form);
  if (state.error) return state;
  redirect(await destinationAfterSignIn(safePath(form.get("next")), true));
}

export async function changeName(_: FormState, form: FormData): Promise<FormState> {
  const state = await saveName(form);
  if (state.success) revalidatePath("/", "layout");
  return state;
}

export async function setNotifications(on: boolean): Promise<FormState> {
  const viewer = await requirePlayer("/profilo");
  const { error } = await (await createClient())
    .from("profiles")
    .update({ email_notifications: on })
    .eq("id", viewer.id);
  if (error) {
    console.error("Salvataggio degli avvisi non riuscito", error.code);
    return { error: it.errors.generic };
  }
  refresh();
  return {};
}

export async function deleteAccount(): Promise<FormState> {
  await requirePlayer("/profilo/cancella");
  const supabase = await createClient();
  const { error } = await supabase.rpc("delete_account");
  if (error) return { error: explain("Cancellazione dell'account", error) };
  // L'account non c'è più: qui si tolgono solo i cookie.
  await supabase.auth.signOut({ scope: "local" });
  redirect("/");
}
