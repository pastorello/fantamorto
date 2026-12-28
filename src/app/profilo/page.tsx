import type { Metadata } from "next";
import { Screen } from "@/components/screen";
import stack from "@/components/stack.module.css";
import { SubmitButton } from "@/components/submit-button";
import { signOut } from "@/features/auth/actions";
import { requirePlayer } from "@/features/auth/viewer";
import { changeName } from "@/features/profile/actions";
import { NameForm } from "@/features/profile/name-form";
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
      <form action={signOut} className={`${stack.group} ${stack.push}`}>
        <p className="dettaglio tenue" style={{ overflowWrap: "anywhere" }}>
          {it.profile.signedInAs} {viewer.email}
        </p>
        <SubmitButton variant="secondary" wide>
          {it.profile.signOut}
        </SubmitButton>
      </form>
    </Screen>
  );
}
