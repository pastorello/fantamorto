import type { ReactNode } from "react";
import styles from "./manifesto.module.css";

type Props = { name: string; date: string; children?: ReactNode; source: ReactNode };

/** L'annuncio di un decesso confermato. Sobrio: nome, data, età, fonte. */
export function Manifesto({ name, date, children, source }: Props) {
  return (
    <article className={styles.manifesto}>
      <p className={`dettaglio ${styles.date}`}>{date}</p>
      <h2 className="titolone">{name}</h2>
      {children && <div className={styles.announce}>{children}</div>}
      <p className="dettaglio">{source}</p>
    </article>
  );
}
