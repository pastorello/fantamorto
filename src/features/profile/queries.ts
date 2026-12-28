import "server-only";
import { createClient } from "@/lib/supabase/server";

/** Se questa persona vuole gli avvisi via email. */
export async function wantsNotifications(id: string): Promise<boolean> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("profiles").select("email_notifications").eq("id", id).single();
  if (error) throw new Error(`Lettura degli avvisi non riuscita: ${error.code}`);
  return data.email_notifications;
}
