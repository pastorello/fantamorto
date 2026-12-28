import styles from "./captain-label.module.css";
import { it } from "@/messages/it";

/** Il capitano, con il crisantemo. */
export function CaptainLabel() {
  return (
    <span className={`dettaglio ${styles.label}`}>
      <svg width="18" height="18" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" aria-hidden="true">
        <path
          fill="currentColor"
          d="M12 8.500c-3-3-1.500-6.500 0-6.500s3 3.500 0 6.500zM12 15.500c3 3 1.500 6.500 0 6.500s-3-3.500 0-6.500zM8.500 12c-3 3-6.500 1.500-6.500 0s3.500-3 6.500 0zM15.500 12c3-3 6.500-1.500 6.500 0s-3.500 3-6.500 0z"
        />
        <circle cx="12" cy="12" r="3" fill="currentColor" />
        <path d="M6 6l2.500 2.500M18 6l-2.500 2.500M6 18l2.500-2.500M18 18l-2.500-2.500" />
      </svg>
      {it.team.captain}
    </span>
  );
}
