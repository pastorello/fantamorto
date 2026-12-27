import { ButtonLink } from "@/components/button";
import { Screen } from "@/components/screen";
import stack from "@/components/stack.module.css";
import { getViewer, requirePlayer } from "@/features/auth/viewer";
import { it } from "@/messages/it";
import styles from "./home.module.css";

export default async function HomePage() {
  return (await getViewer()) ? <PlayerHome /> : <Welcome />;
}

function Welcome() {
  return (
    <Screen>
      <div className={styles.intro}>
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
      <div className={stack.push}>
        <ButtonLink href="/accedi" wide>
          {it.home.enter}
        </ButtonLink>
      </div>
    </Screen>
  );
}

async function PlayerHome() {
  const { displayName } = await requirePlayer("/");
  return (
    <Screen>
      <h1 className="titolo">{it.home.greeting(displayName)}</h1>
      <section className={styles.empty}>
        <h2 className="titoletto">{it.home.emptyTitle}</h2>
        <p className="tenue">{it.home.emptyText}</p>
      </section>
      <ButtonLink href="/profilo" variant="secondary" wide>
        {it.home.profile}
      </ButtonLink>
    </Screen>
  );
}
