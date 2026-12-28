"use client";

import { useActionState } from "react";
import { Field } from "@/components/field";
import { FormMessage } from "@/components/form-message";
import stack from "@/components/stack.module.css";
import { SubmitButton } from "@/components/submit-button";
import { it } from "@/messages/it";
import { resendCode, verifyCode } from "./actions";

export function CodeForm({ next }: { next: string }) {
  const [state, action] = useActionState(verifyCode, {});
  const [resent, resend] = useActionState(resendCode, {});
  return (
    <>
      <form action={action} className={stack.form} noValidate>
        <input type="hidden" name="next" value={next} />
        <Field
          label={it.code.code}
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          error={state.error}
          required
        />
        <SubmitButton wide>{it.code.confirm}</SubmitButton>
      </form>
      <form action={resend} className={stack.group}>
        <p className="dettaglio tenue">{it.code.spam}</p>
        <SubmitButton variant="text">{it.code.resend}</SubmitButton>
        <FormMessage error={resent.error} success={resent.success} />
      </form>
    </>
  );
}
