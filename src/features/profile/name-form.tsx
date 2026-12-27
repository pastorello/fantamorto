"use client";

import { useActionState } from "react";
import { Field } from "@/components/field";
import { FormMessage } from "@/components/form-message";
import type { FormState } from "@/components/form-state";
import stack from "@/components/stack.module.css";
import { SubmitButton } from "@/components/submit-button";
import { it } from "@/messages/it";

type Props = {
  action: (state: FormState, form: FormData) => Promise<FormState>;
  label: string;
  submit: string;
  name?: string;
  next?: string;
};

export function NameForm({ action, label, submit, name, next }: Props) {
  const [state, formAction] = useActionState(action, {});
  return (
    <form action={formAction} className={stack.form} noValidate>
      {next && <input type="hidden" name="next" value={next} />}
      <Field
        label={label}
        name="name"
        autoComplete="nickname"
        placeholder={it.name.example}
        defaultValue={state.value ?? name}
        error={state.error}
        required
      />
      <SubmitButton wide>{submit}</SubmitButton>
      <FormMessage success={state.success} />
    </form>
  );
}
