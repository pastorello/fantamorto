import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { FormMessage } from "@/components/form-message";
import { Screen } from "@/components/screen";
import stack from "@/components/stack.module.css";
import { SubmitButton } from "@/components/submit-button";
import { signInWithGoogle } from "@/features/auth/actions";
import { EmailForm } from "@/features/auth/email-form";
import { isEmbeddedBrowser } from "@/features/auth/embedded-browser";
import { getViewer } from "@/features/auth/viewer";
import { safePath } from "@/lib/safe-path";
import { it } from "@/messages/it";

export const metadata: Metadata = { title: it.signIn.title };

export default async function SignInPage({ searchParams }: PageProps<"/accedi">) {
  const params = await searchParams;
  const next = safePath(params.next);
  if (await getViewer()) redirect(next);
  const embedded = isEmbeddedBrowser((await headers()).get("user-agent") ?? "");

  return (
    <Screen title={it.signIn.title} back="/">
      <p>{it.signIn.lead}</p>
      <EmailForm next={next} />
      <form action={signInWithGoogle} className={stack.group}>
        <p className="tenue">{it.signIn.or}</p>
        <input type="hidden" name="next" value={next} />
        <SubmitButton variant="secondary" wide>
          {it.signIn.google}
        </SubmitButton>
        {embedded && <p className="dettaglio tenue">{it.signIn.embeddedHint}</p>}
        <FormMessage error={params.errore === "google" ? it.errors.google : undefined} />
      </form>
    </Screen>
  );
}
