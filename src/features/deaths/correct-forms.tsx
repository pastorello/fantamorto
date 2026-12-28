"use client";

import { useActionState } from "react";
import { Field } from "@/components/field";
import { FormMessage } from "@/components/form-message";
import type { FormState } from "@/components/form-state";
import stack from "@/components/stack.module.css";
import { SubmitButton } from "@/components/submit-button";
import type { SavedBonus } from "@/features/leagues/rules";
import { it } from "@/messages/it";
import { BonusChoices } from "./bonus-choices";

type Action = (state: FormState, form: FormData) => Promise<FormState>;

export function BonusesForm({ action, bonuses, chosen }: { action: Action; bonuses: SavedBonus[]; chosen: string[] }) {
  const [state, formAction] = useActionState(action, {});
  return (
    <form action={formAction} className={stack.form}>
      <BonusChoices bonuses={bonuses} chosen={chosen} />
      <FormMessage error={state.error} />
      <SubmitButton wide>{it.correct.saveBonuses}</SubmitButton>
    </form>
  );
}

export function CancelForm({ action }: { action: Action }) {
  const [state, formAction] = useActionState(action, {});
  return (
    <form action={formAction} className={stack.form} noValidate>
      <Field
        label={it.correct.reason}
        name="reason"
        defaultValue={state.value}
        placeholder={it.correct.cancelExample}
        maxLength={200}
        autoComplete="off"
        error={state.error}
        required
      />
      <SubmitButton variant="secondary" wide>
        {it.correct.cancel}
      </SubmitButton>
    </form>
  );
}
