import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Screen } from "@/components/screen";
import { CodeForm } from "@/features/auth/code-form";
import { emailSignInEnabled } from "@/features/auth/email-sign-in";
import { getPendingEmail } from "@/features/auth/pending-email";
import { safePath, withNext } from "@/lib/safe-path";
import { it } from "@/messages/it";

export const metadata: Metadata = { title: it.code.title };

export default async function CodePage({ searchParams }: PageProps<"/accedi/codice">) {
  const next = safePath((await searchParams).next);
  const signIn = withNext("/accedi", next);
  const email = await getPendingEmail();
  if (!email || !emailSignInEnabled()) redirect(signIn);

  return (
    <Screen title={it.code.title} back={signIn}>
      <p style={{ overflowWrap: "anywhere" }}>{it.code.lead(email)}</p>
      <CodeForm next={next} />
      <p>
        <Link href={signIn}>{it.code.otherEmail}</Link>
      </p>
    </Screen>
  );
}
