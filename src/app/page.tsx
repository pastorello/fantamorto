import Link from "next/link";
import { ButtonLink } from "@/components/button";
import { Icon } from "@/components/icon";
import { Logo } from "@/components/logo";
import rows from "@/components/rows.module.css";
import { Screen } from "@/components/screen";
import stack from "@/components/stack.module.css";
import { getViewer, requirePlayer } from "@/features/auth/viewer";

import { invitePath } from "@/features/leagues/pending-invite";
import { getMyLeagues, getRepeatedLeagues } from "@/features/leagues/queries";
import { it } from "@/messages/it";
import styles from "./home.module.css";

export default async function HomePage() {
  return (await getViewer()) ? <PlayerHome /> : <Welcome />;
}

function Welcome() {
  return (
    <Screen>
      <div className={styles.intro}>
        <Logo />
        <h1 className="titolone">{it.app.name}</h1>
        <p>{it.home.lead}</p>
      </div>
      <section className={styles.how}>
        <h2 className="titoletto">{it.home.howTitle}</h2>
        <ol className={styles.steps}>
          {it.home.how.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </section>
      <div className={`${stack.group} ${stack.push}`}>
        <StartButtons />
        <ButtonLink href="/accedi" variant="text">
          {it.home.signIn}
        </ButtonLink>
      </div>
    </Screen>
  );
}

function StartButtons() {
  return (
    <>
      <ButtonLink href="/leghe/nuova" wide>
        {it.home.create}
      </ButtonLink>
      <ButtonLink href="/codice" variant="secondary" wide>
        {it.home.enterCode}
      </ButtonLink>
    </>
  );
}

async function PlayerHome() {
  const { displayName } = await requirePlayer("/");
  const [leagues, repeated] = await Promise.all([getMyLeagues(), getRepeatedLeagues()]);
  return (
    <Screen>
      <h1 className="titolo">{it.home.greeting(displayName)}</h1>
      {repeated.length > 0 && (
        <section className={stack.group}>
          <h2 className="titoletto">{it.home.repeated}</h2>
          <ul className={rows.rows}>
            {repeated.map(({ name, admin, code }) => (
              <li key={code}>
                <Link href={invitePath(code)} className={`${rows.row} ${rows.link}`}>
                  <span className={rows.main}>
                    <span className="nome">{name}</span>
                    <span className="dettaglio tenue">{it.home.repeatedBy(admin)}</span>
                  </span>
                  <Icon name="avanti" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {leagues.length > 0 ? (
        <section className={stack.group}>
          <h2 className="titoletto">{it.home.leagues}</h2>
          <ul className={rows.rows}>
            {leagues.map((league) => (
              <li key={league.id}>
                <Link href={`/leghe/${league.id}`} className={`${rows.row} ${rows.link}`}>
                  <span className={rows.main}>
                    <span className="nome">{league.name}</span>
                    <span className="dettaglio tenue">{it.phases[league.phase]}</span>
                    {league.phase === "running" && league.pending > 0 && (
                      <span className="dettaglio">{it.pending.count(league.pending)}</span>
                    )}
                  </span>
                  <Icon name="avanti" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <section className={stack.empty}>
          <h2 className="titoletto">{it.home.emptyTitle}</h2>
          <p className="tenue">{it.home.emptyText}</p>
        </section>
      )}
      <div className={`${stack.group} ${stack.push}`}>
        <StartButtons />
        <ButtonLink href="/profilo" variant="text">
          {it.home.profile}
        </ButtonLink>
      </div>
    </Screen>
  );
}
