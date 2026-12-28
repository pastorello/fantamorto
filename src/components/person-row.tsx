import Link from "next/link";
import type { ReactNode } from "react";
import { it } from "@/messages/it";
import { CaptainLabel } from "./captain-label";
import { CursedLabel } from "./cursed-label";
import styles from "./person-row.module.css";

type Props = {
  name: string;
  detail: string;
  points?: number;
  isCaptain?: boolean;
  isCursed?: boolean;
  /** Spenta: non si può scegliere, e `detail` spiega perché. A lutto: decesso confermato. */
  look?: "off" | "mourning";
  /** Tutta la riga porta qui. */
  href?: string;
  children?: ReactNode;
};

/** Un personaggio, in squadra o nella ricerca. */
export function PersonRow({ name, detail, points, isCaptain, isCursed, look, href, children }: Props) {
  return (
    <li className={`${styles.row} ${look ? styles[look] : ""}`}>
      <div className={styles.texts}>
        {href ? (
          <Link href={href} className={`nome ${styles.link}`}>
            {name}
          </Link>
        ) : (
          <span className="nome">{name}</span>
        )}
        <span className={`dettaglio ${styles.detail}`}>{detail}</span>
        {isCaptain && <CaptainLabel />}
        {isCursed && <CursedLabel />}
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

/** `ordered` quando l'ordine è la notizia, come in classifica. */
export function PersonRows({ ordered, children }: { ordered?: boolean; children: ReactNode }) {
  const List = ordered ? "ol" : "ul";
  return <List className={styles.rows}>{children}</List>;
}
