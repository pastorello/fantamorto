import Link from "next/link";
import type { ReactNode } from "react";
import { it } from "@/messages/it";
import { Icon } from "./icon";
import styles from "./screen.module.css";

type Props = {
  title?: string;
  back?: string;
  /** Un dato breve a destra del titolo. */
  note?: string;
  /** Da mettere dove compaiono dati dei personaggi. */
  wikidata?: boolean;
  /** La barra in fondo di una lega avviata. */
  bar?: ReactNode;
  children: ReactNode;
};

export function Screen({ title, back, note, wikidata, bar, children }: Props) {
  return (
    <div className={styles.screen}>
      {title && (
        <header className={styles.header}>
          {back && (
            <Link className={styles.back} href={back} aria-label={it.common.back}>
              <Icon name="indietro" />
            </Link>
          )}
          <h1 className="titoletto">{title}</h1>
          {note && <span className={`punti ${styles.note}`}>{note}</span>}
        </header>
      )}
      <main className={styles.body}>{children}</main>
      {wikidata && (
        <footer className={`dettaglio tenue ${styles.credit}`}>
          <a href="https://www.wikidata.org/">{it.common.wikidata}</a>
        </footer>
      )}
      {bar}
    </div>
  );
}
