"use client";

import { useActionState } from "react";
import { Field } from "@/components/field";
import stack from "@/components/stack.module.css";
import { SubmitButton } from "@/components/submit-button";
import { it } from "@/messages/it";
import { findInvite } from "./actions";

export function InviteCodeForm() {
  const [state, formAction] = useActionState(findInvite, {});
  return (
    <form action={formAction} className={stack.form} noValidate>
      <Field
        label={it.enterCode.label}
        name="code"
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        placeholder={it.enterCode.example}
        defaultValue={state.value}
        error={state.error}
        required
      />
      <SubmitButton wide>{it.enterCode.submit}</SubmitButton>
    </form>
  );
}
