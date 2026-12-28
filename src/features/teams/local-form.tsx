"use client";

import { Field } from "@/components/field";
import { FormMessage } from "@/components/form-message";
import stack from "@/components/stack.module.css";
import { SubmitButton } from "@/components/submit-button";
import { useForm } from "@/components/use-form";
import { it } from "@/messages/it";
import { proposeLocal } from "./actions";

export function LocalForm({ leagueId, today }: { leagueId: string; today: string }) {
  const { state, pending, form } = useForm(proposeLocal.bind(null, leagueId), {});
  const text = it.local;
  return (
    <form {...form} className={stack.form}>
      <Field
        label={text.name}
        name="name"
        placeholder={text.nameExample}
        maxLength={60}
        autoComplete="off"
        autoCapitalize="words"
        error={state.errors?.name}
        required
      />
      <Field
        label={text.bornOn}
        name="bornOn"
        type="date"
        min="1900-01-01"
        max={today}
        autoComplete="off"
        error={state.errors?.bornOn}
        required
      />
      <p className="dettaglio tenue">{text.privacy}</p>
      <FormMessage error={state.error} />
      <SubmitButton wide pending={pending}>
        {text.submit}
      </SubmitButton>
    </form>
  );
}
