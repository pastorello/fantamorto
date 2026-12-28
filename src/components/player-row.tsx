import Link from "next/link";
import { it } from "@/messages/it";
import { Medallion } from "./medallion";
import styles from "./person-row.module.css";

type Props = {
  href: string;
  name: string;
  detail: string;
  isMine: boolean;
  place?: number;
  points?: number;
  isFirst?: boolean;
};

/** Un giocatore, in classifica o tra le squadre. La riga porta alla sua squadra. */
export function PlayerRow({ href, name, detail, isMine, place, points, isFirst }: Props) {
  return (
    <li className={`${styles.row} ${isMine ? styles.mine : ""}`}>
      {place !== undefined && <span className={`punti ${styles.place}`}>{place}</span>}
      <Medallion name={name} first={isFirst} />
      <div className={styles.texts}>
        <Link href={href} className={`nome ${styles.link}`}>
          {name}
        </Link>
        <span className={`dettaglio ${styles.detail}`}>{detail}</span>
      </div>
      {points !== undefined && (
        <span className="punti" aria-label={it.team.points(points)}>
          {points}
        </span>
      )}
    </li>
  );
}
