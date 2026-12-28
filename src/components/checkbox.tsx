import type { ComponentProps } from "react";
import styles from "./checkbox.module.css";

type Props = { label: string; hint?: string | null; note?: string } & Omit<ComponentProps<"input">, "type" | "className">;

export function Checkbox({ label, hint, note, ...input }: Props) {
  return (
    <label className={styles.checkbox}>
      <input {...input} type="checkbox" />
      <span>
        {label}
        {hint && <span className={`dettaglio tenue ${styles.hint}`}>{hint}</span>}
      </span>
      {note && <span className={`punti ${styles.note}`}>{note}</span>}
    </label>
  );
}
