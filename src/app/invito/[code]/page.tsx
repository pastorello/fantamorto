import type { Metadata } from "next";
import { ActionButton } from "@/components/action-button";
import { ButtonLink } from "@/components/button";
import { Screen } from "@/components/screen";
import stack from "@/components/stack.module.css";
import { getViewer } from "@/features/auth/viewer";
import { acceptInvite } from "@/features/leagues/actions";
import { parseInviteCode } from "@/features/leagues/invite-code";
import { getInvite } from "@/features/leagues/queries";
import { RulesList } from "@/features/leagues/rules-list";
import { it } from "@/messages/it";
import styles from "./invite.module.css";

async function readInvite(params: Promise<{ code: string }>) {
  const code = parseInviteCode((await params).code);
  const invite = code && (await getInvite(code));
  return invite ? { code, ...invite } : null;
}

export async function generateMetadata({ params }: PageProps<"/invito/[code]">): Promise<Metadata> {
  const invite = await readInvite(params);
  // È ciò che la chat mostra sotto il link. Non deve finire nei motori di ricerca.
  return {
    title: invite ? it.invite.chatTitle(invite.admin, invite.league) : it.invite.title,
    robots: { index: false },
  };
}

export default async function InvitePage({ params }: PageProps<"/invito/[code]">) {
  const invite = await readInvite(params);
  if (!invite) {
    return (
      <Screen title={it.invite.title} back="/">
        <div className={stack.group}>
          <h2 className="titolo">{it.invite.goneTitle}</h2>
          <p>{it.invite.goneText}</p>
        </div>
        {(await getViewer()) && (
          <ButtonLink href="/" wide>
            {it.invite.yourLeagues}
          </ButtonLink>
        )}
        <ButtonLink href="/codice" variant="secondary" wide>
          {it.home.enterCode}
        </ButtonLink>
      </Screen>
    );
  }

  return (
    <Screen title={it.invite.title} back="/">
      <div className={styles.manifesto}>
        <p>{it.invite.from(invite.admin)}</p>
        <h2 className="titolo">{invite.league}</h2>
      </div>
      <section className={stack.group}>
        <h2 className="titoletto">{it.league.rules}</h2>
        <RulesList rules={invite.rules} />
      </section>
      <div className={stack.push}>
        <ActionButton action={acceptInvite.bind(null, invite.code)} wide>
          {it.invite.accept}
        </ActionButton>
      </div>
    </Screen>
  );
}
