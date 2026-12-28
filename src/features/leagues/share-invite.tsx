"use client";

import { useState, useSyncExternalStore } from "react";
import { Button } from "@/components/button";
import { FormMessage } from "@/components/form-message";
import stack from "@/components/stack.module.css";
import { it } from "@/messages/it";

const never = () => () => {};

/** Il link si scrive nel browser: così è sempre quello dell'indirizzo da cui si sta usando l'app. */
export function ShareInvite({ league, path, code }: { league: string; path: string; code: string }) {
  const canShare = useSyncExternalStore(never, () => Boolean(navigator.share), () => false);
  const [result, setResult] = useState<{ error?: string; success?: string }>({});
  const message = () => it.invite.message(league, new URL(path, location.origin).href, code);

  async function copy() {
    try {
      await navigator.clipboard.writeText(message());
      setResult({ success: it.invite.copied });
    } catch {
      setResult({ error: it.invite.notCopied });
    }
  }

  async function share() {
    setResult({});
    try {
      await navigator.share({ text: message() });
    } catch (error) {
      // Chiudere il pannello senza scegliere una chat non è un errore.
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        setResult({ error: it.invite.notShared });
      }
    }
  }

  return (
    <div className={stack.group}>
      {canShare && (
        <Button type="button" wide onClick={share}>
          {it.invite.share}
        </Button>
      )}
      <Button type="button" wide variant={canShare ? "secondary" : "primary"} onClick={copy}>
        {it.invite.copy}
      </Button>
      <FormMessage {...result} />
    </div>
  );
}
