import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ActionButton } from "@/components/action-button";
import { ButtonLink } from "@/components/button";
import { Icon } from "@/components/icon";
import { Illustration } from "@/components/illustration";
import rows from "@/components/rows.module.css";
import { Screen } from "@/components/screen";
import stack from "@/components/stack.module.css";
import { requirePlayer } from "@/features/auth/viewer";
import { disableInvite, openEnrollment, renewInvite } from "@/features/leagues/actions";
import { formatInviteCode } from "@/features/leagues/invite-code";
import { hasStarted } from "@/features/leagues/phase";
import { getLeague, type League } from "@/features/leagues/queries";
import { RulesList } from "@/features/leagues/rules-list";
import { ShareInvite } from "@/features/leagues/share-invite";
import { teamProgress } from "@/features/teams/progress";
import { getTeam, getVoters } from "@/features/teams/queries";
import { formatDate } from "@/lib/dates";
import { it } from "@/messages/it";
import styles from "./league.module.css";
import { TeamsReview } from "./teams-review";
import { Standings } from "./standings";

export async function generateMetadata({ params }: PageProps<"/leghe/[id]">): Promise<Metadata> {
  return { title: (await getLeague((await params).id))?.name };
}

export default async function LeaguePage({ params }: PageProps<"/leghe/[id]">) {
  const { id } = await params;
  const viewer = await requirePlayer(`/leghe/${id}`);
  const league = await getLeague(id);
  if (!league) notFound();
  if (hasStarted(league.phase)) return <Standings league={league} viewerId={viewer.id} />;
  const isAdmin = league.adminId === viewer.id;
  const inReview = league.phase === "review";
  const voters = inReview ? await getVoters(id) : null;

  return (
    <Screen title={it.league.title} back="/">
      <div className={styles.heading}>
        <h2 className="titolo">{league.name}</h2>
        <p className="azione tenue">{it.phases[league.phase]}</p>
        <p>{it.league.startsOn(formatDate(league.rules.startsOn))}</p>
      </div>
      {isAdmin && league.phase === "preparation" && (
        <section className={stack.group}>
          <p>{it.league.openText}</p>
          <ActionButton action={openEnrollment.bind(null, id)} wide>
            {it.league.open}
          </ActionButton>
        </section>
      )}
      {isAdmin && league.phase === "enrollment" && <Invite league={league} />}
      {league.phase === "enrollment" && <Team league={league} viewerId={viewer.id} />}
      {voters && <TeamsReview league={league} viewerId={viewer.id} isVoter={voters.has(viewer.id)} />}
      <Players league={league} viewerId={viewer.id} voters={voters} />
      {isAdmin && league.phase === "enrollment" && (
        <section className={stack.group}>
          <h2 className="titoletto">{it.league.revealTitle}</h2>
          <p>{it.league.revealText}</p>
          <ButtonLink href={`/leghe/${id}/scopri`} variant="secondary" wide>
            {it.league.reveal}
          </ButtonLink>
        </section>
      )}
      {isAdmin && inReview && (
        <section className={stack.group}>
          <h2 className="titoletto">{it.league.startTitle}</h2>
          <p>{it.league.startText}</p>
          <ButtonLink href={`/leghe/${id}/avvia`} variant="secondary" wide>
            {it.league.start}
          </ButtonLink>
        </section>
      )}
      <section className={stack.group}>
        <h2 className="titoletto">{it.league.rules}</h2>
        <RulesList rules={league.rules} />
        {isAdmin && (
          <ButtonLink href={`/leghe/${id}/regole`} variant="secondary" wide>
            {it.league.editRules}
          </ButtonLink>
        )}
      </section>
      <ButtonLink href={`/leghe/${id}/esci`} variant="text">
        {it.league.leave}
      </ButtonLink>
    </Screen>
  );
}

function Invite({ league: { id, name, inviteCode } }: { league: League }) {
  if (!inviteCode) {
    return (
      <section className={stack.form}>
        <div className={stack.group}>
          <h2 className="titoletto">{it.invite.offTitle}</h2>
          <p>{it.invite.offText}</p>
        </div>
        <ActionButton action={renewInvite.bind(null, id)} wide>
          {it.invite.renew}
        </ActionButton>
      </section>
    );
  }

  const code = formatInviteCode(inviteCode);
  return (
    <section className={stack.form}>
      <div className={styles.code}>
        <h2 className="dettaglio">{it.invite.code}</h2>
        <p className={styles.characters}>{code}</p>
      </div>
      <ShareInvite league={name} path={`/invito/${code}`} code={code} />
      <div>
        <ActionButton action={disableInvite.bind(null, id)} variant="text">
          {it.invite.disable}
        </ActionButton>
        <p className="dettaglio tenue">{it.invite.disableHint}</p>
      </div>
    </section>
  );
}

async function Team({ league, viewerId }: { league: League; viewerId: string }) {
  const me = league.players.find(({ id }) => id === viewerId);
  if (!me) return null;
  const team = await getTeam(league.id, viewerId);
  return (
    <section className={stack.group}>
      {me.ready && !me.isAdmin && <Illustration name="clessidra" />}
      <h2 className="titoletto">{it.league.team}</h2>
      <p>{teamProgress(team, league.rules)}</p>
      <ButtonLink href={`/leghe/${league.id}/squadra`} variant={me.ready ? "secondary" : "primary"} wide>
        {me.ready ? it.league.seeTeam : it.league.buildTeam}
      </ButtonLink>
    </section>
  );
}

type PlayersProps = {
  league: League;
  viewerId: string;
  /** Mentre le squadre si approvano: chi deve rispondere, e se ha finito. */
  voters: Map<string, boolean> | null;
};

function Players({ league, viewerId, voters }: PlayersProps) {
  const isAdmin = league.adminId === viewerId;
  return (
    <section className={stack.group}>
      <h2 className="titoletto">{it.league.players}</h2>
      <ul className={rows.rows}>
        {league.players.map((player) => {
          const ready = player.ready ? it.league.ready : it.league.notReady;
          const done = voters?.get(player.id);
          const status = voters
            ? done === undefined
              ? null
              : done
                ? it.review.voterDone
                : it.review.voterWaiting
            : isAdmin && player.namesChosen !== null
              ? it.league.names(ready, player.namesChosen, league.rules.namesPerTeam)
              : ready;
          const good = voters ? done : player.ready;
          return (
            <li key={player.id} className={rows.row}>
              <span className={rows.main}>
                <span className="nome">
                  {player.id === viewerId ? it.league.you(player.name) : player.name}
                </span>
                {(status || player.isAdmin) && (
                  <span className={`dettaglio ${styles.status} ${good ? styles.ready : "tenue"}`}>
                    <Icon name={good ? "fatto" : "squadre"} size={18} />
                    {player.isAdmin ? it.league.adminStatus(status) : status}
                  </span>
                )}
              </span>
              {isAdmin && !player.isAdmin && (
                <ButtonLink
                  href={`/leghe/${league.id}/giocatori/${player.id}`}
                  variant="text"
                  aria-label={it.league.managePlayer(player.name)}
                >
                  {it.league.manage}
                </ButtonLink>
              )}
            </li>
          );
        })}
      </ul>
      {!voters && <p className="dettaglio tenue">{it.league.hidden}</p>}
    </section>
  );
}
