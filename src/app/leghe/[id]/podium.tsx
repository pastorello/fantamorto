import { Illustration } from "@/components/illustration";
import { Medallion } from "@/components/medallion";
import stack from "@/components/stack.module.css";
import { it } from "@/messages/it";
import styles from "./podium.module.css";

type Player = { id: string; name: string; place: number; points: number };
type Props = { title: string; note: string; players: Player[]; isFinal: boolean };

/** I primi tre posti. Chi è pari sta sullo stesso gradino, chi non ha punti non sale. */
export function Podium({ title, note, players, isFinal }: Props) {
  const winners = players.filter(({ place, points }) => place <= 3 && points > 0);
  return (
    <section className={stack.group}>
      {isFinal && <Illustration name="cipresso" />}
      <h2 className="titoletto">{title}</h2>
      <p className="tenue">{note}</p>
      {winners.length === 0 ? (
        <p>{it.standings.podiumNone}</p>
      ) : (
        <ol className={styles.podium}>
          {winners.map(({ id, name, place, points }) => (
            <li key={id} className={place === 1 ? styles.first : undefined}>
              <Medallion name={name} first={place === 1} />
              <span className={styles.texts}>
                <span className="dettaglio">{it.standings.place(place)}</span>
                <span className={place === 1 ? "titolo" : "nome"}>{name}</span>
              </span>
              <span className={place === 1 ? "numerone" : "punti"} aria-label={it.team.points(points)}>
                {points}
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
