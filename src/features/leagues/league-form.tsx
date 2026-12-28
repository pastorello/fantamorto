"use client";

import { startTransition, useActionState, useState, type FormEvent } from "react";
import { Button } from "@/components/button";
import { Choices } from "@/components/choices";
import { Field } from "@/components/field";
import { FormMessage } from "@/components/form-message";
import stack from "@/components/stack.module.css";
import { it } from "@/messages/it";
import type { LeagueFormState } from "./actions";
import styles from "./league-form.module.css";
import { MAX_BONUSES, type Rules } from "./rules";

type Props = {
  action: (state: LeagueFormState, form: FormData) => Promise<LeagueFormState>;
  name?: string;
  rules: Rules;
  submit: string;
};

export function LeagueForm({ action, name, rules, submit }: Props) {
  const [state, formAction, pending] = useActionState(action, {});
  const [scoring, setScoring] = useState(rules.fixedPoints === null ? "age" : "fixed");
  const [rows, setRows] = useState(rules.bonuses.map((bonus, id) => ({ id, ...bonus })));
  const [nextId, setNextId] = useState(rows.length);
  const text = it.leagueForm;

  // Con `action` React svuoterebbe i campi dopo un errore. Così ciò che si è scritto resta.
  function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    startTransition(() => formAction(form));
  }

  function addRow() {
    setRows([...rows, { id: nextId, name: "", points: 0 }]);
    setNextId(nextId + 1);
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
        <Choices
          legend={text.scoring}
          name="scoring"
          options={text.scoringOptions}
          defaultValue={scoring}
          onChange={setScoring}
        />
        {scoring === "fixed" && (
          <Field
            label={text.fixedPoints}
            name="fixedPoints"
            type="number"
            inputMode="numeric"
            min={1}
            max={1000}
            defaultValue={rules.fixedPoints ?? undefined}
            error={state.errors?.fixedPoints}
            required
          />
        )}
        <Choices
          legend={text.captain}
          name="captain"
          options={text.captainOptions}
          defaultValue={rules.captainDoubles ? "double" : "none"}
        />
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
      <section className={stack.form}>
        <div className={stack.group}>
          <h2 className="titoletto">{text.bonuses}</h2>
          <p className="tenue">{text.bonusesHint}</p>
        </div>
        {rows.map((row, i) => (
          <fieldset key={row.id} className={styles.bonus}>
            <legend className="dettaglio tenue">{text.bonusNumber(i + 1)}</legend>
            <Field
              label={text.bonusName}
              name="bonusName"
              defaultValue={row.name}
              placeholder={text.bonusExample}
              autoComplete="off"
            />
            <Field
              label={text.bonusPoints}
              name="bonusPoints"
              type="number"
              inputMode="numeric"
              min={1}
              max={1000}
              defaultValue={row.points || undefined}
            />
            <Button
              type="button"
              variant="text"
              aria-label={text.removeBonusNumber(i + 1)}
              onClick={() => setRows(rows.filter(({ id }) => id !== row.id))}
            >
              {text.removeBonus}
            </Button>
          </fieldset>
        ))}
        <FormMessage error={state.errors?.bonuses} />
        {rows.length < MAX_BONUSES && (
          <Button type="button" variant="secondary" wide onClick={addRow}>
            {text.addBonus}
          </Button>
        )}
      </section>
      <div className={stack.group}>
        <FormMessage error={state.error ?? (state.errors && it.errors.checkForm)} />
        <Button type="submit" wide disabled={pending}>
          {pending ? it.common.wait : submit}
        </Button>
      </div>
    </form>
  );
}
