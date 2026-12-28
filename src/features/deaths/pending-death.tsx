"use client";

import { Field } from "@/components/field";
import { Illustration } from "@/components/illustration";
import { FormMessage } from "@/components/form-message";
import { SubmitButton } from "@/components/submit-button";
import { useForm } from "@/components/use-form";
import type { SavedBonus } from "@/features/leagues/rules";
import { it } from "@/messages/it";
import { decideDeath } from "./actions";
import { BonusChoices } from "./bonus-choices";
import styles from "./pending-death.module.css";

type Props = {
  leagueId: string;
  eventId: string;
  name: string;
  detail: string;
  deadline: string;
  source: { url: string; label: string };
  /** Presente se il giorno lo deve scrivere chi amministra. */
  dates?: { min: string; max: string };
  bonuses: SavedBonus[];
};

export function PendingDeath({ leagueId, eventId, name, detail, deadline, source, dates, bonuses }: Props) {
  const { state, pending, form } = useForm(decideDeath.bind(null, leagueId, eventId), {});
  return (
    <section className={styles.card} aria-labelledby={`decesso-${eventId}`}>
      <div className={styles.heading}>
        <Illustration name="lumino" size={64} />
        <div>
          <h2 className="titoletto">{it.pending.title}</h2>
          <p className="dettaglio">{deadline}</p>
        </div>
      </div>
      <div>
        <h3 className="nome" id={`decesso-${eventId}`}>
          {name}
        </h3>
        <p className="dettaglio">{detail}</p>
        <a className={`dettaglio ${styles.source}`} href={source.url} target="_blank" rel="noreferrer">
          {source.label}
        </a>
      </div>
      <form {...form} className={styles.form}>
        {dates && <Field label={it.pending.dateLabel} name="diedOn" type="date" {...dates} />}
        <BonusChoices bonuses={bonuses} />
        <FormMessage error={state.error} />
        <div className={styles.buttons}>
          <SubmitButton variant="secondary" name="decision" value="reject" pending={pending}>
            {it.pending.reject}
          </SubmitButton>
          <SubmitButton name="decision" value="confirm" pending={pending}>
            {it.pending.confirm}
          </SubmitButton>
        </div>
      </form>
      <p className="dettaglio">{it.pending.after}</p>
    </section>
  );
}
