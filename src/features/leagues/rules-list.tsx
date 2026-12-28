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
    [text.repeated, rules.repeatedNames ? text.allowed : text.forbidden],
    [text.startsOn, formatDate(rules.startsOn)],
    [text.endsOn, formatDate(rules.endsOn)],
  ];
  return (
    <dl className={styles.list}>
      {rows.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
      {rules.bonuses.map(({ name, points }, i) => (
        <div key={i}>
          <dt>{text.bonus(name)}</dt>
          <dd>+{points}</dd>
        </div>
      ))}
    </dl>
  );
}
