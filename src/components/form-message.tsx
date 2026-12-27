import { Icon } from "./icon";
import styles from "./form-message.module.css";

type Props = { id?: string; error?: string; success?: string };

/** L'elemento c'è sempre, anche vuoto: così i lettori di schermo annunciano il testo quando arriva. */
export function FormMessage({ id, error, success }: Props) {
  const text = error ?? success;
  return (
    <p
      id={id}
      role={error ? "alert" : "status"}
      className={`dettaglio ${styles.message} ${error ? styles.error : styles.success}`}
    >
      {text && (
        <>
          <Icon name={error ? "attenzione" : "fatto"} size={18} />
          {text}
        </>
      )}
    </p>
  );
}
