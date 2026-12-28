import "server-only";

export type Email = { to: string; subject: string; text: string; html: string };
/** «unknown»: la richiesta è partita ma non si sa com'è finita. Non si riprova, per non spedire due volte. */
export type Outcome = "sent" | "refused" | "unknown";

const NEVER_LEFT = new Set(["ECONNREFUSED", "ENOTFOUND", "EAI_AGAIN", "UND_ERR_CONNECT_TIMEOUT"]);

/** Finché mancano la chiave o il mittente le email restano spente. */
export const emailEnabled = () => Boolean(process.env.BREVO_API_KEY && process.env.EMAIL_FROM);

/** https://developers.brevo.com/reference/sendtransacemail */
export async function sendEmail({ to, subject, text, html }: Email): Promise<Outcome> {
  let response: Response;
  try {
    response = await fetch(process.env.BREVO_API || "https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
      headers: { "api-key": process.env.BREVO_API_KEY!, "content-type": "application/json" },
      body: JSON.stringify({
        sender: { name: "Fantamorto", email: process.env.EMAIL_FROM },
        to: [{ email: to }],
        subject,
        textContent: text,
        htmlContent: html,
      }),
    });
  } catch (error) {
    const code = ((error as Error).cause as { code?: string } | undefined)?.code ?? "";
    console.error("Invio di un'email non riuscito", code);
    return NEVER_LEFT.has(code) ? "refused" : "unknown";
  }
  if (response.ok) return "sent";
  console.error("Brevo ha rifiutato un'email", response.status);
  return response.status === 502 || response.status === 504 ? "unknown" : "refused";
}
