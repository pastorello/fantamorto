"use client";

import type { ComponentProps, MouseEvent } from "react";
import { useFormStatus } from "react-dom";
import { it } from "@/messages/it";
import { Button } from "./button";

type Props = {
  /** Da passare quando il modulo parte da `onSubmit` e React non sa se l'invio è in corso. */
  pending?: boolean;
} & ComponentProps<typeof Button>;

/** Durante l'attesa resta attivabile da tastiera ma non invia: `disabled` farebbe perdere il fuoco. */
export function SubmitButton({ children, pending, ...props }: Props) {
  const status = useFormStatus();
  const waiting = pending ?? status.pending;

  function stopWhileWaiting(event: MouseEvent) {
    if (waiting) event.preventDefault();
  }

  return (
    <Button {...props} type="submit" aria-disabled={waiting || undefined} onClick={stopWhileWaiting}>
      {waiting && props.variant !== "icon" ? it.common.wait : children}
    </Button>
  );
}
