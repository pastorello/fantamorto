import type { ComponentProps } from "react";
import styles from "./checkbox.module.css";

type Props = { label: string; note?: string } & Omit<ComponentProps<"input">, "type" | "className">;

export function Checkbox({ label, note, ...input }: Props) {
  return (
    <label className={styles.checkbox}>
      <input {...input} type="checkbox" />
      <span>{label}</span>
      {note && <span className={`punti ${styles.note}`}>{note}</span>}
    </label>
  );
}
