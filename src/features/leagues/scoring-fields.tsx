"use client";

import { useState } from "react";
import { Choices } from "@/components/choices";
import { Field } from "@/components/field";
import { it } from "@/messages/it";
import type { Rules } from "./rules";

/** Quanto vale un decesso e se il capitano raddoppia. */
export function ScoringFields({ rules, error }: { rules: Rules; error?: string }) {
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
    </>
  );
}
