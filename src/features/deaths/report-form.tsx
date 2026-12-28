"use client";

import { startTransition, useActionState, type FormEvent } from "react";
import { Button } from "@/components/button";
import { Field } from "@/components/field";
import { FormMessage } from "@/components/form-message";
import { Select } from "@/components/select";
import stack from "@/components/stack.module.css";
import type { SavedBonus } from "@/features/leagues/rules";
import { it } from "@/messages/it";
import { reportDeath } from "./actions";
import { BonusChoices } from "./bonus-choices";

type Props = {
  leagueId: string;
  people: { value: string; label: string }[];
  dates: { min: string; max: string };
  bonuses: SavedBonus[];
};

export function ReportForm({ leagueId, people, dates, bonuses }: Props) {
  const [state, action, pending] = useActionState(reportDeath.bind(null, leagueId), {});
  const text = it.report;

  // Con `action` React svuoterebbe i campi dopo un errore. Così ciò che si è scritto resta.
  function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    startTransition(() => action(form));
  }

  return (
    <form action={action} onSubmit={send} className={stack.form} noValidate>
      <Select label={text.person} name="person" empty={text.choose} options={people} error={state.errors?.person} required />
      <Field label={text.date} name="diedOn" type="date" {...dates} error={state.errors?.diedOn} required />
      <Field
        label={text.source}
        name="source"
        type="url"
        inputMode="url"
        autoComplete="off"
        placeholder={text.sourceExample}
        error={state.errors?.source}
        required
      />
      <BonusChoices bonuses={bonuses} />
      <FormMessage error={state.error} />
      <Button type="submit" wide disabled={pending}>
        {pending ? it.common.wait : text.submit}
      </Button>
    </form>
  );
}
