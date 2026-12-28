import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { FormMessage } from "@/components/form-message";
import { Screen } from "@/components/screen";
import stack from "@/components/stack.module.css";
import { SubmitButton } from "@/components/submit-button";
import { signInWithGoogle } from "@/features/auth/actions";
import { EmailForm } from "@/features/auth/email-form";
import { emailSignInEnabled } from "@/features/auth/email-sign-in";
import { isEmbeddedBrowser } from "@/features/auth/embedded-browser";
import { getViewer } from "@/features/auth/viewer";
import { safePath } from "@/lib/safe-path";
import { it } from "@/messages/it";

export const metadata: Metadata = { title: it.signIn.title };

function leadFor(next: string, withEmail: boolean): string {
  if (next === "/leghe/nuova") return it.signIn.leadCreate;
  if (next.startsWith("/invito/")) return it.signIn.leadInvite;
  return withEmail ? it.signIn.lead : it.signIn.leadGoogle;
}

export default async function SignInPage({ searchParams }: PageProps<"/accedi">) {
  const params = await searchParams;
  const next = safePath(params.next);
  if (await getViewer()) redirect(next);
  const embedded = isEmbeddedBrowser((await headers()).get("user-agent") ?? "");
  const withEmail = emailSignInEnabled();

  return (
    <Screen title={it.signIn.title} back="/">
      <p>{leadFor(next, withEmail)}</p>
      {withEmail && <EmailForm next={next} />}
      <form action={signInWithGoogle} className={stack.group}>
        {withEmail && <p className="tenue">{it.signIn.or}</p>}
        <input type="hidden" name="next" value={next} />
        <SubmitButton variant={withEmail ? "secondary" : "primary"} wide>
          {it.signIn.google}
        </SubmitButton>
        {embedded && <p className="dettaglio tenue">{it.signIn.embeddedHint}</p>}
        <FormMessage error={params.errore === "google" ? it.errors.google : undefined} />
      </form>
    </Screen>
  );
}
