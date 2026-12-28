"use client";

import { startTransition, useActionState, useEffect, useRef, type FormEvent } from "react";

/**
 * Un modulo che non perde ciò che si è scritto: con il solo `action` React svuoterebbe i campi
 * dopo un errore. Se un campo è sbagliato, il fuoco va al primo.
 */
export function useForm<S>(action: (state: Awaited<S>, form: FormData) => Promise<S>, initial: Awaited<S>) {
  const [state, formAction, pending] = useActionState(action, initial);
  const ref = useRef<HTMLFormElement>(null);

  useEffect(() => {
    ref.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
  }, [state]);

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const { submitter } = event.nativeEvent as SubmitEvent;
    const form = new FormData(event.currentTarget, submitter);
    startTransition(() => formAction(form));
  }

  return { state, pending, form: { ref, action: formAction, onSubmit, noValidate: true } };
}
