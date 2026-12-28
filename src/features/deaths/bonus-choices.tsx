import { Checkbox } from "@/components/checkbox";
import type { SavedBonus } from "@/features/leagues/rules";
import styles from "@/components/choices.module.css";
import { it } from "@/messages/it";

export function BonusChoices({ bonuses, chosen = [] }: { bonuses: SavedBonus[]; chosen?: string[] }) {
  if (bonuses.length === 0) return null;
  return (
    <fieldset className={styles.group}>
      <legend className="azione">{it.report.bonuses}</legend>
      {bonuses.map(({ id, name, points, description }) => (
        <Checkbox
          key={id}
          name="bonus"
          value={id}
          label={name}
          hint={description}
          note={`+${points}`}
          defaultChecked={chosen.includes(id)}
        />
      ))}
    </fieldset>
  );
}
