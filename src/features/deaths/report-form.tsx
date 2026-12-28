"use client";

import { Field } from "@/components/field";
import { FormMessage } from "@/components/form-message";
import { Select } from "@/components/select";
import stack from "@/components/stack.module.css";
import { SubmitButton } from "@/components/submit-button";
import { useForm } from "@/components/use-form";
import type { SavedBonus } from "@/features/leagues/rules";
import { it } from "@/messages/it";
import { reportDeath } from "./actions";
import { BonusChoices } from "./bonus-choices";

type Props = {
  leagueId: string;
  people: { value: string; label: string }[];
  dates: { min: string; max: string };
  bonuses: SavedBonus[];
  hasLocals: boolean;
};

export function ReportForm({ leagueId, people, dates, bonuses, hasLocals }: Props) {
  const { state, pending, form } = useForm(reportDeath.bind(null, leagueId), {});
  const text = it.report;

  return (
    <form {...form} className={stack.form}>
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
        required={!hasLocals}
      />
      {hasLocals && <p className="dettaglio tenue">{text.sourceLocal}</p>}
      <BonusChoices bonuses={bonuses} />
      <FormMessage error={state.error} />
      <SubmitButton wide pending={pending}>
        {text.submit}
      </SubmitButton>
    </form>
  );
}
