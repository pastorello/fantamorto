import styles from "./medallion.module.css";

/** L'iniziale di un giocatore nella cornice ovale delle foto di famiglia. Il nome è sempre scritto accanto. */
export function Medallion({ name, first }: { name: string; first?: boolean }) {
  return (
    <span className={`${styles.medallion} ${first ? styles.first : ""}`} aria-hidden="true">
      {[...name][0]?.toLocaleUpperCase("it")}
    </span>
  );
}
