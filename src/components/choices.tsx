import styles from "./choices.module.css";

type Option = { value: string; label: string };
type Props = {
  legend: string;
  name: string;
  options: readonly Option[];
  defaultValue: string;
  onChange?: (value: string) => void;
};

/** Poche scelte, tutte in vista. */
export function Choices({ legend, name, options, defaultValue, onChange }: Props) {
  return (
    <fieldset className={styles.group}>
      <legend className="dettaglio">{legend}</legend>
      <div className={styles.options}>
        {options.map(({ value, label }) => (
          <label key={value} className={styles.option}>
            <input
              type="radio"
              name={name}
              value={value}
              defaultChecked={value === defaultValue}
              onChange={() => onChange?.(value)}
            />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
