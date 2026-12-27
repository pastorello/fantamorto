import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Screen } from "@/components/screen";
import { getViewer } from "@/features/auth/viewer";
import { chooseName } from "@/features/profile/actions";
import { NameForm } from "@/features/profile/name-form";
import { safePath, withNext } from "@/lib/safe-path";
import { it } from "@/messages/it";

export const metadata: Metadata = { title: it.name.title };

export default async function NamePage({ searchParams }: PageProps<"/nome">) {
  const next = safePath((await searchParams).next);
  const viewer = await getViewer();
  if (!viewer) redirect(withNext("/accedi", next));
  if (viewer.displayName) redirect(next);

  return (
    <Screen title={it.name.title}>
      <p>{it.name.lead}</p>
      <NameForm action={chooseName} label={it.name.label} submit={it.name.save} next={next} />
    </Screen>
  );
}
