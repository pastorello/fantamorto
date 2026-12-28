"use client";

import { startTransition, useActionState, useState, type FormEvent } from "react";
import { Button } from "@/components/button";
import { Field } from "@/components/field";
import { FormMessage } from "@/components/form-message";
import rows from "@/components/rows.module.css";
import stack from "@/components/stack.module.css";
import { it } from "@/messages/it";
import type { ChangeRulesState, PreviewRow } from "./actions";
import { BonusFields } from "./bonus-fields";
import styles from "./league-form.module.css";
import type { Rules, SavedBonus } from "./rules";
import { ScoringFields } from "./scoring-fields";

type Props = {
  action: (state: ChangeRulesState, form: FormData) => Promise<ChangeRulesState>;
  rules: Rules<SavedBonus>;
};

/** Cambio delle regole a lega avviata: prima l'anteprima della classifica, poi il motivo e il salvataggio. */
export function ChangeRulesForm({ action, rules }: Props) {
  const [state, formAction, pending] = useActionState(action, {});
  // L'anteprima vale solo per le regole con cui è stata chiesta.
  const [staleState, setStaleState] = useState<ChangeRulesState>();
  const isFresh = state !== staleState;
  const preview = isFresh ? state.preview : undefined;
  const text = it.change;

  function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const { submitter } = event.nativeEvent as SubmitEvent;
    const form = new FormData(event.currentTarget, submitter);
    startTransition(() => formAction(form));
  }

  return (
    <form action={formAction} onSubmit={send} className={styles.form} noValidate>
      <div className={styles.form} onChange={() => setStaleState(state)}>
        <section className={stack.form}>
          <ScoringFields rules={rules} error={state.errors?.fixedPoints} />
          <Field
            label={it.leagueForm.endsOn}
            name="endsOn"
            type="date"
            defaultValue={rules.endsOn}
            error={state.errors?.endsOn}
            required
          />
        </section>
        <BonusFields
          bonuses={rules.bonuses}
          error={state.errors?.bonuses}
          onChange={() => setStaleState(state)}
        />
        <p className="tenue">{text.bonusesHint}</p>
      </div>
      {preview ? (
        <section className={stack.form}>
          <Preview rows={preview} />
          <Field
            label={text.reason}
            name="reason"
            placeholder={text.reasonExample}
            maxLength={200}
            autoComplete="off"
            error={state.reasonError}
            required
          />
          <p className="dettaglio tenue">{text.reasonHint}</p>
          <FormMessage error={state.error} />
          <Button type="submit" name="intent" value="save" wide disabled={pending}>
            {pending ? it.common.wait : text.save}
          </Button>
        </section>
      ) : (
        <div className={stack.group}>
          <FormMessage
            error={isFresh ? (state.error ?? (state.errors && it.errors.checkForm)) : undefined}
          />
          <Button type="submit" name="intent" value="preview" wide disabled={pending}>
            {pending ? it.common.wait : text.preview}
          </Button>
        </div>
      )}
    </form>
  );
}

function Preview({ rows: players }: { rows: PreviewRow[] }) {
  return (
    <div className={stack.group}>
      <h2 className="titoletto">{it.change.previewTitle}</h2>
      <ol className={rows.rows}>
        {players.map(({ id, place, name, points, was }) => (
          <li key={id} className={rows.row}>
            <span className="punti">{place}</span>
            <span className={`${rows.main} ${styles.previewName}`}>
              <span className="nome">{name}</span>
              {was && <span className="dettaglio tenue">{it.change.was(was.place, was.points)}</span>}
            </span>
            <span className="punti" aria-label={it.team.points(points)}>
              {points}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
