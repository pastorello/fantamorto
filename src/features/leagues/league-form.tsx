"use client";

import { Choices } from "@/components/choices";
import { Field } from "@/components/field";
import { FormMessage } from "@/components/form-message";
import stack from "@/components/stack.module.css";
import { SubmitButton } from "@/components/submit-button";
import { TextArea } from "@/components/text-area";
import { useForm } from "@/components/use-form";
import { it } from "@/messages/it";
import type { LeagueFormState } from "./actions";
import { BonusFields } from "./bonus-fields";
import styles from "./league-form.module.css";
import { MAX_NOTES, type Rules } from "./rules";
import { ScoringFields } from "./scoring-fields";

type Props = {
  action: (state: LeagueFormState, form: FormData) => Promise<LeagueFormState>;
  name?: string;
  rules: Rules;
  submit: string;
};

export function LeagueForm({ action, name, rules, submit }: Props) {
  const { state, pending, form } = useForm(action, {});
  const text = it.leagueForm;

  return (
    <form {...form} className={styles.form}>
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
        <ScoringFields rules={rules} error={state.errors?.fixedPoints} withLocal />
        <Choices
          legend={text.repeated}
          name="repeated"
          options={text.repeatedOptions}
          defaultValue={rules.repeatedNames ? "allowed" : "forbidden"}
        />
        <Choices
          legend={text.approval}
          name="approval"
          options={text.approvalOptions}
          defaultValue={rules.teamsVoted ? "vote" : "admin"}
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
        <TextArea
          label={text.notes}
          name="notes"
          rows={6}
          maxLength={MAX_NOTES}
          defaultValue={rules.notes ?? ""}
          error={state.errors?.notes}
        />
        <p className="dettaglio tenue">{text.notesHint}</p>
      </div>
      <div className={stack.group}>
        <FormMessage error={state.error ?? (state.errors && it.errors.checkForm)} />
        <SubmitButton wide pending={pending}>
          {submit}
        </SubmitButton>
      </div>
    </form>
  );
}
