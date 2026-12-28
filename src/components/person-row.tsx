import type { ReactNode } from "react";
import { it } from "@/messages/it";
import { CaptainLabel } from "./captain-label";
import styles from "./person-row.module.css";

type Props = {
  name: string;
  detail: string;
  points?: number;
  isCaptain?: boolean;
  /** Spenta: non si può scegliere, e `detail` spiega perché. A lutto: decesso confermato. */
  look?: "off" | "mourning";
  children?: ReactNode;
};

/** Un personaggio, in squadra o nella ricerca. */
export function PersonRow({ name, detail, points, isCaptain, look, children }: Props) {
  return (
    <li className={`${styles.row} ${look ? styles[look] : ""}`}>
      <div className={styles.texts}>
        <span className="nome">{name}</span>
        <span className={`dettaglio ${styles.detail}`}>{detail}</span>
        {isCaptain && <CaptainLabel />}
      </div>
      {points !== undefined && (
        <span className="punti" aria-label={it.team.points(points)}>
          {look === "mourning" ? `+${points}` : points}
        </span>
      )}
      {children}
    </li>
  );
}

export function PersonRows({ children }: { children: ReactNode }) {
  return <ul className={styles.rows}>{children}</ul>;
}
