"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import type { FormState } from "@/components/form-state";
import { requirePlayer } from "@/features/auth/viewer";
import { explain } from "@/features/leagues/explain";
import { isLocal } from "@/features/teams/person";
import { cleanText } from "@/lib/clean-text";
import { parseDate } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { it } from "@/messages/it";
import { parseSource } from "./source";

export type ReportState = {
  errors?: Partial<Record<"person" | "diedOn" | "source", string>>;
  error?: string;
};

const texts = (form: FormData, name: string) =>
  form.getAll(name).filter((value) => typeof value === "string");

/** Conferma o respinge, secondo il bottone premuto. */
export async function decideDeath(
  leagueId: string,
  eventId: string,
  _: FormState,
  form: FormData,
): Promise<FormState> {
  await requirePlayer(`/leghe/${leagueId}`);
  const supabase = await createClient();
  if (form.get("decision") === "reject") {
    const { error } = await supabase.rpc("reject_death", { p_event: eventId });
    if (error) return { error: explain("Rifiuto di un decesso", error) };
    refresh();
    return {};
  }
  const { error } = await supabase.rpc("confirm_death", {
    p_event: eventId,
    // Serve solo se Wikidata non dice il giorno: altrimenti il database usa il suo.
    p_died_on: parseDate(form.get("diedOn")) as string,
    p_bonuses: texts(form, "bonus"),
  });
  if (error) return { error: explain("Conferma di un decesso", error) };
  redirect(`/leghe/${leagueId}/decessi/${eventId}`);
}

export async function reportDeath(leagueId: string, _: ReportState, form: FormData): Promise<ReportState> {
  await requirePlayer(`/leghe/${leagueId}/segnala`);
  const person = String(form.get("person") ?? "");
  const diedOn = parseDate(form.get("diedOn"));
  const source = parseSource(form.get("source"));
  // Per un local la fonte si può lasciare vuota, ma se c'è deve essere un indirizzo.
  const sourceIsFine = source !== null || (isLocal(person) && !form.get("source"));
  if (!person || !diedOn || !sourceIsFine) {
    return {
      errors: {
        person: person ? undefined : it.errors.personMissing,
        diedOn: diedOn ? undefined : it.errors.dateMissing,
        source: sourceIsFine ? undefined : it.errors.sourceFormat,
      },
    };
  }

  const supabase = await createClient();
  const { data: eventId, error } = await supabase.rpc("report_death", {
    p_league: leagueId,
    p_person: person,
    p_died_on: diedOn,
    // I tipi generati non dicono che questo argomento può essere null.
    p_source: source as string,
    p_bonuses: texts(form, "bonus"),
  });
  if (error) return { error: explain("Segnalazione di un decesso", error) };
  redirect(`/leghe/${leagueId}/decessi/${eventId}`);
}

export async function cancelDeath(
  leagueId: string,
  eventId: string,
  _: FormState,
  form: FormData,
): Promise<FormState> {
  await requirePlayer(`/leghe/${leagueId}/decessi/${eventId}/correggi`);
  const typed = String(form.get("reason") ?? "");
  const reason = cleanText(typed, 2, 200);
  if (!reason) return { error: it.errors.reason, value: typed };
  const { error } = await (
    await createClient()
  ).rpc("cancel_death", { p_event: eventId, p_reason: reason });
  if (error) return { error: explain("Annullamento di una conferma", error), value: typed };
  redirect(`/leghe/${leagueId}`);
}

export async function changeBonuses(
  leagueId: string,
  eventId: string,
  _: FormState,
  form: FormData,
): Promise<FormState> {
  await requirePlayer(`/leghe/${leagueId}/decessi/${eventId}/correggi`);
  const { error } = await (
    await createClient()
  ).rpc("change_bonuses", { p_event: eventId, p_bonuses: texts(form, "bonus") });
  if (error) return { error: explain("Cambio dei bonus", error) };
  redirect(`/leghe/${leagueId}/decessi/${eventId}`);
}
