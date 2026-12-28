import Link from "next/link";
import { it } from "@/messages/it";
import { Icon } from "./icon";
import styles from "./league-bar.module.css";

type Place = "standings" | "teams" | "rules";

/** Le tre stanze di una lega avviata. */
export function LeagueBar({ leagueId, current }: { leagueId: string; current: Place }) {
  const places = [
    ["standings", "", "classifica"],
    ["teams", "/squadre", "squadre"],
    ["rules", "/regole", "regole"],
  ] as const;
  return (
    <nav className={styles.bar} aria-label={it.bar.label}>
      {places.map(([place, path, icon]) => (
        <Link
          key={place}
          href={`/leghe/${leagueId}${path}`}
          className="dettaglio"
          aria-current={place === current ? "page" : undefined}
        >
          <Icon name={icon} />
          {it.bar[place]}
        </Link>
      ))}
    </nav>
  );
}
