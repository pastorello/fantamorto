import type { Phase } from "./queries";

export const hasStarted = (phase: Phase) => phase === "running" || phase === "finished";
