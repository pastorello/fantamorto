import { formatDate } from "@/lib/dates";
import { it } from "@/messages/it";
import type { Rules } from "./rules";
import styles from "./rules-list.module.css";

export function RulesList({ rules }: { rules: Rules }) {
  const text = it.rules;
  const rows: [string, string][] = [
    [text.namesPerTeam, String(rules.namesPerTeam)],
    [text.scoring, rules.fixedPoints === null ? text.byAge : text.fixed(rules.fixedPoints)],
    [text.captain, rules.captainDoubles ? text.doubles : text.none],
    [text.cursed, rules.cursedUnder40 ? text.cursedWorth : text.none],
    [text.local, rules.localPerson ? text.localExtra : text.none],
    [text.repeated, rules.repeatedNames ? text.allowed : text.forbidden],
    [text.approval, rules.teamsVoted ? text.byVote : text.byAdmin],
    [text.startsOn, formatDate(rules.startsOn)],
    [text.endsOn, formatDate(rules.endsOn)],
  ];
  return (
    <>
      <dl className={styles.list}>
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
        {rules.bonuses.map(({ name, points, description }, i) => (
          <div key={i}>
            <dt>
              {text.bonus(name)}
              {description && <span className={`dettaglio ${styles.when}`}>{description}</span>}
            </dt>
            <dd>+{points}</dd>
          </div>
        ))}
      </dl>
      {rules.notes && (
        <section>
          <h3 className="titoletto">{text.notes}</h3>
          <p className={styles.notes}>{rules.notes}</p>
        </section>
      )}
    </>
  );
}
