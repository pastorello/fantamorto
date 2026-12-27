"use client";

import { useActionState } from "react";
import { Field } from "@/components/field";
import stack from "@/components/stack.module.css";
import { SubmitButton } from "@/components/submit-button";
import { it } from "@/messages/it";
import { requestCode } from "./actions";

export function EmailForm({ next }: { next: string }) {
  const [state, action] = useActionState(requestCode, {});
  return (
    <form action={action} className={stack.form} noValidate>
      <input type="hidden" name="next" value={next} />
      <Field
        label={it.signIn.email}
        name="email"
        type="email"
        autoComplete="email"
        placeholder={it.signIn.emailExample}
        defaultValue={state.value}
        error={state.error}
        required
      />
      <SubmitButton wide>{it.signIn.sendCode}</SubmitButton>
    </form>
  );
}
