import { useId, type ComponentProps } from "react";
import { FormMessage } from "./form-message";
import styles from "./field.module.css";

type Props = {
  label: string;
  empty: string;
  options: { value: string; label: string }[];
  error?: string;
} & Omit<ComponentProps<"select">, "className" | "id" | "children">;

export function Select({ label, empty, options, error, ...select }: Props) {
  const id = useId();
  return (
    <div className={styles.field}>
      <label className="dettaglio" htmlFor={id}>
        {label}
      </label>
      <select
        {...select}
        id={id}
        className={`testo ${styles.input}`}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-errore` : undefined}
      >
        <option value="">{empty}</option>
        {options.map(({ value, label: text }) => (
          <option key={value} value={value}>
            {text}
          </option>
        ))}
      </select>
      <FormMessage id={`${id}-errore`} error={error} />
    </div>
  );
}
