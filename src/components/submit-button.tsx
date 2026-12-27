"use client";

import type { ComponentProps } from "react";
import { useFormStatus } from "react-dom";
import { it } from "@/messages/it";
import { Button } from "./button";

export function SubmitButton({ children, ...props }: ComponentProps<typeof Button>) {
  const { pending } = useFormStatus();
  return (
    <Button {...props} type="submit" disabled={pending}>
      {pending ? it.common.wait : children}
    </Button>
  );
}
