import rows from "@/components/rows.module.css";
import stack from "@/components/stack.module.css";
import type { League } from "@/features/leagues/queries";
import { it } from "@/messages/it";
import styles from "./start.module.css";

type Props = { league: League; viewerId: string; title: string; text: string };

/** Chi non ha ancora la squadra al completo, prima di un passo che non torna indietro. */
export function Unfinished({ league, viewerId, title, text }: Props) {
  return (
    <section className={stack.group}>
      <h3 className="titoletto">{title}</h3>
      <ul className={rows.rows}>
        {league.players
          .filter(({ ready }) => !ready)
          .map((player) => (
            <li key={player.id} className={rows.row}>
              <span className={`nome ${rows.main}`}>
                {player.id === viewerId ? it.league.you(player.name) : player.name}
              </span>
              <span className={styles.count}>
                {it.team.count(player.namesChosen ?? 0, league.rules.namesPerTeam)}
              </span>
            </li>
          ))}
      </ul>
      <p>{text}</p>
    </section>
  );
}
