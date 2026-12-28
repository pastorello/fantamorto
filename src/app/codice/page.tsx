import type { Metadata } from "next";
import { Screen } from "@/components/screen";
import { InviteCodeForm } from "@/features/leagues/code-form";
import { it } from "@/messages/it";

export const metadata: Metadata = { title: it.enterCode.title };

export default function EnterCodePage() {
  return (
    <Screen title={it.enterCode.title} back="/">
      <p>{it.enterCode.lead}</p>
      <InviteCodeForm />
    </Screen>
  );
}
