import "server-only";
import { appSecret } from "@/lib/app-secret";
import { emailEnabled, sendEmail } from "@/lib/email";
import { createJobClient } from "@/lib/supabase/job";
import { writeEmail } from "./message";

/** Dopo questo tempo non si prende in carico altro: ci pensa il giro successivo. */
const LAST_START = 25_000;

/** Spedisce gli avvisi in attesa. Finché le email sono spente non ne tocca nessuno. */
export async function sendNotifications(): Promise<{ enabled: boolean; sent: number; refused: number }> {
  const appUrl = process.env.APP_URL;
  if (!emailEnabled() || !appUrl) return { enabled: false, sent: 0, refused: 0 };
  const supabase = createJobClient();
  const started = Date.now();
  const total = { enabled: true, sent: 0, refused: 0 };
  while (Date.now() - started < LAST_START) {
    const { data, error } = await supabase.rpc("claim_notifications", { p_secret: appSecret() });
    if (error) throw new Error(`Lettura degli avvisi non riuscita: ${error.code}`);
    if (data.length === 0) break;

    const outcomes = await Promise.all(
      data.map(async (row) => {
        const email = writeEmail(
          {
            kind: row.kind,
            automatic: row.automatic,
            author: row.author_name,
            person: row.person_name,
            reason: row.reason,
            details: row.details,
            leagueId: row.league_id,
            league: row.league_name,
            diedOn: row.died_on,
          },
          appUrl,
        );
        return { id: row.id, outcome: await sendEmail({ to: row.email, ...email }) };
      }),
    );
    const ids = (wanted: string) => outcomes.filter(({ outcome }) => outcome === wanted).map(({ id }) => id);
    const sent = ids("sent");
    const refused = ids("refused");
    const settled = await supabase.rpc("settle_notifications", {
      p_secret: appSecret(),
      p_sent: sent,
      p_refused: refused,
    });
    if (settled.error) throw new Error(`Salvataggio degli invii non riuscito: ${settled.error.code}`);
    total.sent += sent.length;
    total.refused += refused.length;
  }
  return total;
}
