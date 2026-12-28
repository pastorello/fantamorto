"use client";

import { useState } from "react";
import { Checkbox } from "@/components/checkbox";
import { Choices } from "@/components/choices";
import { Field } from "@/components/field";
import { it } from "@/messages/it";
import choices from "@/components/choices.module.css";
import type { Rules } from "./rules";

type Props = { rules: Rules; error?: string; withLocal?: boolean };

/** Quanto vale un decesso. `withLocal` finché si può ancora decidere se c'è il local. */
export function ScoringFields({ rules, error, withLocal }: Props) {
  const [scoring, setScoring] = useState(rules.fixedPoints === null ? "age" : "fixed");
  const text = it.leagueForm;
  return (
    <>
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
          error={error}
          required
        />
      )}
      <Choices
        legend={text.captain}
        name="captain"
        options={text.captainOptions}
        defaultValue={rules.captainDoubles ? "double" : "none"}
      />
      <fieldset className={choices.group}>
        <legend className="dettaglio">{text.extra}</legend>
        <Checkbox name="cursed" label={text.cursed} hint={text.cursedHint} defaultChecked={rules.cursedUnder40} />
        {withLocal && (
          <Checkbox name="local" label={text.local} hint={text.localHint} defaultChecked={rules.localPerson} />
        )}
      </fieldset>
    </>
  );
}
