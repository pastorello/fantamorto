"use client";

import { useState } from "react";
import { Field } from "@/components/field";
import { FormMessage } from "@/components/form-message";
import rows from "@/components/rows.module.css";
import stack from "@/components/stack.module.css";
import { SubmitButton } from "@/components/submit-button";
import { TextArea } from "@/components/text-area";
import { useForm } from "@/components/use-form";
import { it } from "@/messages/it";
import type { ChangeRulesState, PreviewRow } from "./actions";
import { BonusFields } from "./bonus-fields";
import styles from "./league-form.module.css";
import { MAX_NOTES, type Rules, type SavedBonus } from "./rules";
import { ScoringFields } from "./scoring-fields";

type Props = {
  action: (state: ChangeRulesState, form: FormData) => Promise<ChangeRulesState>;
  rules: Rules<SavedBonus>;
};

/** Cambio delle regole a lega avviata: prima l'anteprima della classifica, poi il motivo e il salvataggio. */
export function ChangeRulesForm({ action, rules }: Props) {
  const { state, pending, form } = useForm(action, {});
  // L'anteprima vale solo per le regole con cui è stata chiesta.
  const [staleState, setStaleState] = useState<ChangeRulesState>();
  const isFresh = state !== staleState;
  const preview = isFresh ? state.preview : undefined;
  const text = it.change;

  return (
    <form {...form} className={styles.form}>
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
        <div className={stack.group}>
          <TextArea
            label={it.leagueForm.notes}
            name="notes"
            rows={6}
            maxLength={MAX_NOTES}
            defaultValue={rules.notes ?? ""}
            error={state.errors?.notes}
          />
          <p className="dettaglio tenue">{it.leagueForm.notesHint}</p>
        </div>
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
          <SubmitButton name="intent" value="save" wide pending={pending}>
            {text.save}
          </SubmitButton>
        </section>
      ) : (
        <div className={stack.group}>
          <FormMessage
            error={isFresh ? (state.error ?? (state.errors && it.errors.checkForm)) : undefined}
          />
          <SubmitButton name="intent" value="preview" wide pending={pending}>
            {text.preview}
          </SubmitButton>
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
