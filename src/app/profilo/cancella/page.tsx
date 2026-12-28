import type { Metadata } from "next";
import Link from "next/link";
import { ActionButton } from "@/components/action-button";
import rows from "@/components/rows.module.css";
import { Icon } from "@/components/icon";
import { Screen } from "@/components/screen";
import { requirePlayer } from "@/features/auth/viewer";
import { hasStarted } from "@/features/leagues/phase";
import { getLeaguesToHandOver } from "@/features/leagues/queries";
import { deleteAccount } from "@/features/profile/actions";
import { it } from "@/messages/it";

export const metadata: Metadata = { title: it.deleteAccount.title };

export default async function DeleteAccountPage() {
  const viewer = await requirePlayer("/profilo/cancella");
  const blocking = await getLeaguesToHandOver(viewer.id);
  return (
    <Screen title={it.deleteAccount.title} back="/profilo">
      <p>{it.deleteAccount.text}</p>
      <p>{it.deleteAccount.leagues}</p>
      {blocking.length > 0 ? (
        <>
          <p>{it.deleteAccount.blocked}</p>
          <ul className={rows.rows}>
            {blocking.map(({ id, name, phase }) => (
              <li key={id}>
                <Link
                  href={hasStarted(phase) ? `/leghe/${id}/regole` : `/leghe/${id}`}
                  className={`${rows.row} ${rows.link}`}
                >
                  <span className={`nome ${rows.main}`}>{name}</span>
                  <Icon name="avanti" />
                </Link>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <ActionButton action={deleteAccount} variant="secondary" wide>
          {it.deleteAccount.confirm}
        </ActionButton>
      )}
    </Screen>
  );
}
