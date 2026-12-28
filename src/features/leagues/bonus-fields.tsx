"use client";

import { useState } from "react";
import { Button } from "@/components/button";
import { Field } from "@/components/field";
import { FormMessage } from "@/components/form-message";
import stack from "@/components/stack.module.css";
import { it } from "@/messages/it";
import styles from "./league-form.module.css";
import { MAX_BONUSES, type Bonus } from "./rules";

type Props = { bonuses: (Bonus & { id?: string })[]; error?: string; onChange?: () => void };

/** Le righe dei bonus dentro un modulo. Un bonus già salvato si porta dietro il suo identificativo. */
export function BonusFields({ bonuses, error, onChange }: Props) {
  const [rows, setRows] = useState(bonuses.map((bonus, key) => ({ key, ...bonus })));
  const [nextKey, setNextKey] = useState(rows.length);
  const text = it.leagueForm;

  function addRow() {
    setRows([...rows, { key: nextKey, name: "", points: 0 }]);
    setNextKey(nextKey + 1);
  }

  function removeRow(key: number) {
    setRows(rows.filter((row) => row.key !== key));
    onChange?.();
  }

  return (
    <section className={stack.form}>
      <div className={stack.group}>
        <h2 className="titoletto">{text.bonuses}</h2>
        <p className="tenue">{text.bonusesHint}</p>
      </div>
      {rows.map((row, i) => (
        <fieldset key={row.key} className={styles.bonus}>
          <legend className="dettaglio tenue">{text.bonusNumber(i + 1)}</legend>
          <input type="hidden" name="bonusId" value={row.id ?? ""} />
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
            onClick={() => removeRow(row.key)}
          >
            {text.removeBonus}
          </Button>
        </fieldset>
      ))}
      <FormMessage error={error} />
      {rows.length < MAX_BONUSES && (
        <Button type="button" variant="secondary" wide onClick={addRow}>
          {text.addBonus}
        </Button>
      )}
    </section>
  );
}
