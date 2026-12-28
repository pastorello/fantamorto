import { it } from "@/messages/it";
import { Icon } from "./icon";
import styles from "./captain-label.module.css";

/** La morte maledetta: il nome sotto i 40 anni che vale il 50% in più. */
export function CursedLabel() {
  return (
    <span className={`dettaglio ${styles.label} ${styles.cursed}`}>
      <Icon name="attenzione" size={18} />
      {it.team.cursed}
    </span>
  );
}
