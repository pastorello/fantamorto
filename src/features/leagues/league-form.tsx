"use client";

import { startTransition, useActionState, type FormEvent } from "react";
import { Button } from "@/components/button";
import { Choices } from "@/components/choices";
import { Field } from "@/components/field";
import { FormMessage } from "@/components/form-message";
import stack from "@/components/stack.module.css";
import { it } from "@/messages/it";
import type { LeagueFormState } from "./actions";
import { BonusFields } from "./bonus-fields";
import styles from "./league-form.module.css";
import type { Rules } from "./rules";
import { ScoringFields } from "./scoring-fields";

type Props = {
  action: (state: LeagueFormState, form: FormData) => Promise<LeagueFormState>;
  name?: string;
  rules: Rules;
  submit: string;
};

export function LeagueForm({ action, name, rules, submit }: Props) {
  const [state, formAction, pending] = useActionState(action, {});
  const text = it.leagueForm;

  // Con `action` React svuoterebbe i campi dopo un errore. Così ciò che si è scritto resta.
  function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    startTransition(() => formAction(form));
  }

  return (
    <form action={formAction} onSubmit={send} className={styles.form} noValidate>
      <Field
        label={text.name}
        name="name"
        defaultValue={name}
        placeholder={text.nameExample}
        autoComplete="off"
        error={state.errors?.name}
        required
      />
      <section className={stack.form}>
        <div className={stack.group}>
          <h2 className="titoletto">{text.rules}</h2>
          <p className="tenue">{text.rulesHint}</p>
        </div>
        <Field
          label={text.namesPerTeam}
          name="namesPerTeam"
          type="number"
          inputMode="numeric"
          min={3}
          max={20}
          defaultValue={rules.namesPerTeam}
          error={state.errors?.namesPerTeam}
          required
        />
        <ScoringFields rules={rules} error={state.errors?.fixedPoints} />
        <Choices
          legend={text.repeated}
          name="repeated"
          options={text.repeatedOptions}
          defaultValue={rules.repeatedNames ? "allowed" : "forbidden"}
        />
        <Field
          label={text.startsOn}
          name="startsOn"
          type="date"
          defaultValue={rules.startsOn}
          error={state.errors?.startsOn}
          required
        />
        <Field
          label={text.endsOn}
          name="endsOn"
          type="date"
          defaultValue={rules.endsOn}
          error={state.errors?.endsOn}
          required
        />
      </section>
      <BonusFields bonuses={rules.bonuses} error={state.errors?.bonuses} />
      <div className={stack.group}>
        <FormMessage error={state.error ?? (state.errors && it.errors.checkForm)} />
        <Button type="submit" wide disabled={pending}>
          {pending ? it.common.wait : submit}
        </Button>
      </div>
    </form>
  );
}
