import { addDays } from "@/lib/dates";
import type { Phase } from "./queries";

export const hasStarted = (phase: Phase) => phase === "running" || phase === "finished";

/** Le squadre si compongono a iscrizioni aperte, e si ritoccano mentre si approvano. */
export const isBuilding = (phase: Phase) => phase === "enrollment" || phase === "review";

/** Dopo la fine c'è ancora una settimana per confermare i decessi avvenuti prima. */
export const lastDecisionDay = (endsOn: string) => addDays(endsOn, 7);
