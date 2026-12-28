import "server-only";
import { appSecret } from "@/lib/app-secret";
import { createJobClient } from "@/lib/supabase/job";
import { getPeople, WikidataBusy } from "@/lib/wikidata";

/** Dopo questo tempo non si comincia un altro gruppo: ci pensa il giro dell'ora dopo. */
const LAST_START = 30_000;

/**
 * Il controllo giornaliero: rilegge da Wikidata i nomi in gioco e consegna tutto al database,
 * che crea le proposte e conferma quelle scadute. Ripeterlo non crea doppioni.
 */
export async function checkDeaths(): Promise<{ checked: number; busy: boolean }> {
  const supabase = createJobClient();
  const started = Date.now();
  let checked = 0;
  while (Date.now() - started < LAST_START) {
    const { data: ids, error } = await supabase.rpc("people_to_check", { p_secret: appSecret() });
    if (error) throw new Error(`Lettura dei nomi da controllare non riuscita: ${error.code}`);
    if (ids.length === 0) break;

    let people: Awaited<ReturnType<typeof getPeople>>;
    try {
      people = await getPeople(ids);
    } catch (busy) {
      if (busy instanceof WikidataBusy) return { checked, busy: true };
      throw busy;
    }
    // Di una voce che non risponde si manda solo l'identificativo: resta vero ciò che si sapeva.
    const found = ids.map((id) => ({ ...people.get(id), id }));
    const saved = await supabase.rpc("record_checks", { p_secret: appSecret(), p_people: found });
    if (saved.error) throw new Error(`Salvataggio dei controlli non riuscito: ${saved.error.code}`);
    checked += ids.length;
  }
  return { checked, busy: false };
}
