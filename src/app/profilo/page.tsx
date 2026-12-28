import type { Metadata } from "next";
import { ActionButton } from "@/components/action-button";
import { ButtonLink } from "@/components/button";
import { Screen } from "@/components/screen";
import stack from "@/components/stack.module.css";
import { SubmitButton } from "@/components/submit-button";
import { signOut } from "@/features/auth/actions";
import { requirePlayer } from "@/features/auth/viewer";
import { changeName, setNotifications } from "@/features/profile/actions";
import { NameForm } from "@/features/profile/name-form";
import { wantsNotifications } from "@/features/profile/queries";
import { emailEnabled } from "@/lib/email";
import { it } from "@/messages/it";

export const metadata: Metadata = { title: it.profile.title };

export default async function ProfilePage() {
  const viewer = await requirePlayer("/profilo");
  return (
    <Screen title={it.profile.title} back="/">
      <NameForm
        action={changeName}
        label={it.profile.label}
        submit={it.profile.save}
        name={viewer.displayName}
      />
      {emailEnabled() && <Notifications on={await wantsNotifications(viewer.id)} />}
      <form action={signOut} className={`${stack.group} ${stack.push}`}>
        <p className="dettaglio tenue" style={{ overflowWrap: "anywhere" }}>
          {it.profile.signedInAs} {viewer.email}
        </p>
        <SubmitButton variant="secondary" wide>
          {it.profile.signOut}
        </SubmitButton>
      </form>
      <ButtonLink href="/profilo/cancella" variant="text">
        {it.profile.deleteAccount}
      </ButtonLink>
    </Screen>
  );
}

function Notifications({ on }: { on: boolean }) {
  return (
    <section className={stack.group}>
      <h2 className="titoletto">{it.profile.notifications}</h2>
      <p className="tenue">{it.profile.notificationsHint}</p>
      <p>{on ? it.profile.notificationsOn : it.profile.notificationsOff}</p>
      <ActionButton action={setNotifications.bind(null, !on)} variant="secondary" wide>
        {on ? it.profile.turnOff : it.profile.turnOn}
      </ActionButton>
    </section>
  );
}
