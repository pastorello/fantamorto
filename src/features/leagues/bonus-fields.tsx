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

  function update(kept: typeof rows) {
    setRows(kept);
    onChange?.();
  }

  return (
    <section className={stack.form}>
      <div className={stack.group}>
        <h2 className="titoletto">{text.bonuses}</h2>
        <p className="tenue">{text.bonusesHint}</p>
      </div>
      {rows.length > 0 && (
        <div className={styles.bonuses}>
          {rows.map((row, i) => (
            <BonusRow
              key={row.key}
              bonus={row}
              number={i + 1}
              onRemove={() => update(rows.filter((one) => one.key !== row.key))}
            />
          ))}
        </div>
      )}
      <FormMessage error={error} />
      {rows.length < MAX_BONUSES && (
        <Button type="button" variant="secondary" wide onClick={addRow}>
          {text.addBonus}
        </Button>
      )}
      {rows.length > 1 && (
        <Button type="button" variant="text" onClick={() => update([])}>
          {text.removeAllBonuses}
        </Button>
      )}
    </section>
  );
}

type RowProps = { bonus: Bonus & { id?: string }; number: number; onRemove: () => void };

/** Un bonus già scritto è una riga sola, che si apre per cambiarlo. */
function BonusRow({ bonus, number, onRemove }: RowProps) {
  const text = it.leagueForm;
  return (
    <details open={bonus.name === ""}>
      <summary>
        <span>{bonus.name || text.newBonus}</span>
        {bonus.points > 0 && <span className="punti">+{bonus.points}</span>}
      </summary>
      <fieldset className={styles.bonus} aria-label={text.bonusNumber(number)}>
        <input type="hidden" name="bonusId" value={bonus.id ?? ""} />
        <Field
          label={text.bonusName}
          name="bonusName"
          defaultValue={bonus.name}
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
          defaultValue={bonus.points || undefined}
        />
        <div className={styles.wide}>
          <Field
            label={text.bonusDescription}
            name="bonusDescription"
            defaultValue={bonus.description ?? ""}
            placeholder={text.bonusDescriptionExample}
            maxLength={200}
            autoComplete="off"
          />
        </div>
        <Button type="button" variant="text" aria-label={text.removeBonusNumber(number)} onClick={onRemove}>
          {text.removeBonus}
        </Button>
      </fieldset>
    </details>
  );
}
