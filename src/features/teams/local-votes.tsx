import { ActionButton } from "@/components/action-button";
import { PersonRow, PersonRows } from "@/components/person-row";
import stack from "@/components/stack.module.css";
import { todayInRome } from "@/lib/dates";
import { it } from "@/messages/it";
import { voteLocal } from "./actions";
import styles from "./local-votes.module.css";
import { ageOn } from "./person";
import type { Local } from "./queries";

/** I local degli altri, da approvare prima dell'avvio. Non si dice chi li ha proposti. */
export function LocalVotes({ leagueId, locals }: { leagueId: string; locals: Local[] }) {
  if (locals.length === 0) return null;
  const today = todayInRome();
  return (
    <section className={stack.group}>
      <h2 className="titoletto">{it.local.votesTitle}</h2>
      <p>{it.local.votesText}</p>
      <PersonRows>
        {locals.map(({ id, name, bornOn, myVote }) => {
          const age = it.team.age(ageOn(bornOn, today));
          const answer = myVote === null ? null : myVote ? it.local.approved : it.local.refused;
          return (
            <PersonRow key={id} name={name} detail={answer ? `${age}. ${answer}` : age}>
              <div className={styles.answers}>
                {myVote !== false && (
                  <ActionButton
                    action={voteLocal.bind(null, leagueId, id, false)}
                    variant={myVote === null ? "secondary" : "text"}
                    aria-label={it.local.refuseNamed(name)}
                  >
                    {it.local.refuse}
                  </ActionButton>
                )}
                {myVote !== true && (
                  <ActionButton
                    action={voteLocal.bind(null, leagueId, id, true)}
                    variant={myVote === null ? "primary" : "text"}
                    aria-label={it.local.approveNamed(name)}
                  >
                    {it.local.approve}
                  </ActionButton>
                )}
              </div>
            </PersonRow>
          );
        })}
      </PersonRows>
    </section>
  );
}
