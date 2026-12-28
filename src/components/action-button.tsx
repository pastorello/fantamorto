"use client";

import { useActionState, type ComponentProps } from "react";
import { FormMessage } from "./form-message";
import type { FormState } from "./form-state";
import stack from "./stack.module.css";
import { SubmitButton } from "./submit-button";

type Props = { action: () => Promise<FormState> } & ComponentProps<typeof SubmitButton>;

/** Un bottone che fa una cosa sola sul server e, se non riesce, lo dice lì accanto. */
export function ActionButton({ action, ...button }: Props) {
  const [state, formAction] = useActionState(action, {});
  return (
    <form action={formAction} className={stack.group}>
      <SubmitButton {...button} />
      <FormMessage error={state.error} />
    </form>
  );
}
