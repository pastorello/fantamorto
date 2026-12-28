"use client";

import { useState } from "react";
import { Checkbox } from "@/components/checkbox";
import choices from "@/components/choices.module.css";
import { FormMessage } from "@/components/form-message";
import stack from "@/components/stack.module.css";
import { SubmitButton } from "@/components/submit-button";
import { useForm } from "@/components/use-form";
import { it } from "@/messages/it";
import { voteTeam, type VoteState } from "./actions";

type Name = {
  id: string;
  name: string;
  /** Età e per cosa è conosciuto. */
  about: string;
  status: string;
  isCaptain: boolean;
  isCursed: boolean;
  /** Su chi è già morto non si risponde. */
  canVote: boolean;
  /** Come aveva risposto chi guarda. */
  isRejected: boolean;
};
type Props = { leagueId: string; playerId: string; names: Name[] };

/** La risposta su una squadra intera: si segnano i nomi che non vanno bene, gli altri si approvano. */
export function VoteForm({ leagueId, playerId, names }: Props) {
  const people = names.filter(({ canVote }) => canVote).map(({ id }) => id);
  const { state, pending, form } = useForm<VoteState>(voteTeam.bind(null, leagueId, playerId, people), {});
  const [rejected, setRejected] = useState(names.filter(({ isRejected }) => isRejected).map(({ id }) => id));
  const marked = rejected.filter((id) => people.includes(id)).length;
  const text = it.review;

  return (
    <form {...form} className={stack.form}>
      <p>{text.hint}</p>
      <fieldset className={choices.group}>
        <legend className="dettaglio">{text.legend}</legend>
        {names.map(({ id, name, about, status, isCaptain, isCursed, canVote }) => (
          <Checkbox
            key={id}
            name="rejected"
            value={id}
            label={name}
            hint={[about, isCaptain && it.team.captainShort, isCursed && it.team.cursedShort, status]
              .filter(Boolean)
              .join(", ")}
            checked={rejected.includes(id)}
            disabled={!canVote}
            onChange={({ target }) =>
              setRejected((now) => (target.checked ? [...now, id] : now.filter((one) => one !== id)))
            }
          />
        ))}
      </fieldset>
      <div className={stack.group}>
        <FormMessage error={state.error} success={state.saved ? text.saved : undefined} />
        <SubmitButton wide pending={pending}>
          {marked === 0 ? text.approve : text.reject(marked)}
        </SubmitButton>
      </div>
    </form>
  );
}
