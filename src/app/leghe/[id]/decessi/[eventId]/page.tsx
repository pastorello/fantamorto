import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ButtonLink } from "@/components/button";
import { LeagueBar } from "@/components/league-bar";
import { Manifesto } from "@/components/manifesto";
import { Screen } from "@/components/screen";
import stack from "@/components/stack.module.css";
import { requirePlayer } from "@/features/auth/viewer";
import { getDeaths, getPoints, type Death, type Points } from "@/features/deaths/queries";
import { getLeague } from "@/features/leagues/queries";
import type { Rules } from "@/features/leagues/rules";
import { ageOn } from "@/features/teams/person";
import { formatDate } from "@/lib/dates";
import { it } from "@/messages/it";
import styles from "./death.module.css";

export const metadata: Metadata = { title: it.death.title };

export default async function DeathPage({ params }: PageProps<"/leghe/[id]/decessi/[eventId]">) {
  const { id, eventId } = await params;
  const viewer = await requirePlayer(`/leghe/${id}/decessi/${eventId}`);
  const league = await getLeague(id);
  if (!league) notFound();
  const [deaths, allPoints] = await Promise.all([getDeaths(id, "confirmed"), getPoints(id)]);
  const death = deaths.find((one) => one.id === eventId);
  if (!death?.diedOn) notFound();

  const nameOf = (playerId: string | null) => league.players.find((one) => one.id === playerId)?.name;
  const points = allPoints
    .filter((one) => one.eventId === eventId)
    .map((one) => ({ ...one, name: nameOf(one.playerId) ?? "" }))
    .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, "it"));
  const signer = nameOf(death.decidedBy);
  const decision = signer
    ? it.death.confirmedBy(signer)
    : death.decidedBy
      ? it.death.confirmed
      : it.death.confirmedByApp;

  return (
    <Screen title={it.death.title} back={`/leghe/${id}`} bar={<LeagueBar leagueId={id} current="standings" />}>
      <Manifesto
        name={death.name}
        date={it.death.dateAndAge(formatDate(death.diedOn), ageOn(death.bornOn, death.diedOn))}
        source={
          death.source && (
            <a href={death.source.url} target="_blank" rel="noreferrer">
              {death.source.wikidata ? it.death.sourceWikidata : it.death.source}
            </a>
          )
        }
      >
        <p>{it.death.announce}</p>
        {points.map(({ playerId, name, total }) => (
          <p key={playerId} className="nome">
            {name}, +{total}
          </p>
        ))}
      </Manifesto>
      {points.map((one) => (
        <section key={one.playerId} className={stack.group}>
          <h2 className="titoletto">{it.death.pointsOf(one.name)}</h2>
          <Sum points={one} death={death} rules={league.rules} />
        </section>
      ))}
      <p className="dettaglio tenue">{decision}</p>
      {league.adminId === viewer.id && league.phase === "running" && (
        <ButtonLink href={`/leghe/${id}/decessi/${eventId}/correggi`} variant="secondary" wide>
          {it.correct.title}
        </ButtonLink>
      )}
    </Screen>
  );
}

function Sum({ points, death, rules }: { points: Points; death: Death; rules: Rules }) {
  const { age, base, isCaptain, isCursed, total } = points;
  // Con il capitano il mezzo punto sparisce nel raddoppio, senza si arrotonda in su.
  const half = !isCursed ? 0 : isCaptain ? base / 2 : Math.ceil(base / 2);
  const why =
    rules.fixedPoints !== null ? it.death.fixed : 100 - age >= 1 ? it.death.byAge(age) : it.death.atLeastOne(age);
  return (
    <dl className={styles.sum}>
      <div>
        <dt>{why}</dt>
        <dd className="punti">{base}</dd>
      </div>
      {isCursed && (
        <div>
          <dt>{it.death.cursed}</dt>
          <dd className="punti">+{half.toLocaleString("it")}</dd>
        </div>
      )}
      {isCaptain && (
        <div>
          <dt>{it.death.captain}</dt>
          <dd className="punti">+{(base + half).toLocaleString("it")}</dd>
        </div>
      )}
      {death.bonuses.map((bonus) => (
        <div key={bonus.id}>
          <dt>{it.death.bonus(bonus.name)}</dt>
          <dd className="punti">+{bonus.points}</dd>
        </div>
      ))}
      <div className={styles.total}>
        <dt className="titoletto">{it.death.total}</dt>
        <dd className="numerone">{total}</dd>
      </div>
    </dl>
  );
}
