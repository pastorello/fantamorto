import Link from "next/link";
import type { ComponentProps } from "react";
import styles from "./button.module.css";

type Look = { variant?: "primary" | "secondary" | "text" | "icon"; wide?: boolean };

function className({ variant = "primary", wide }: Look) {
  if (variant === "icon") return styles.icon;
  if (variant === "text") return `azione ${styles.text}`;
  return ["azione", styles.button, variant === "secondary" && styles.secondary, wide && styles.wide]
    .filter(Boolean)
    .join(" ");
}

export function Button({ variant, wide, ...props }: Look & Omit<ComponentProps<"button">, "className">) {
  return <button {...props} className={className({ variant, wide })} />;
}

export function ButtonLink({ variant, wide, ...props }: Look & Omit<ComponentProps<typeof Link>, "className">) {
  return <Link {...props} className={className({ variant, wide })} />;
}
