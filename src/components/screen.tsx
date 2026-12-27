import Link from "next/link";
import type { ReactNode } from "react";
import { it } from "@/messages/it";
import { Icon } from "./icon";
import styles from "./screen.module.css";

type Props = { title?: string; back?: string; children: ReactNode };

export function Screen({ title, back, children }: Props) {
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
        </header>
      )}
      <main className={styles.body}>{children}</main>
    </div>
  );
}
