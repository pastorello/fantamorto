import { useId, type ComponentProps } from "react";
import { FormMessage } from "./form-message";
import styles from "./field.module.css";

type Props = { label: string; error?: string } & Omit<ComponentProps<"textarea">, "className" | "id">;

export function TextArea({ label, error, ...input }: Props) {
  const id = useId();
  return (
    <div className={styles.field}>
      <label className="dettaglio" htmlFor={id}>
        {label}
      </label>
      <textarea
        {...input}
        id={id}
        className={`testo ${styles.input} ${styles.area}`}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-errore` : undefined}
      />
      <FormMessage id={`${id}-errore`} error={error} />
    </div>
  );
}
