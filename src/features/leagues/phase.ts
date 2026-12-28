import { addDays } from "@/lib/dates";
import type { Phase } from "./queries";

export const hasStarted = (phase: Phase) => phase === "running" || phase === "finished";

/** Dopo la fine c'è ancora una settimana per confermare i decessi avvenuti prima. */
export const lastDecisionDay = (endsOn: string) => addDays(endsOn, 7);
