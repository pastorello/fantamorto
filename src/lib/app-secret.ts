import "server-only";

/**
 * Il segreto che l'app condivide con il Vault del database. Con questo il database accetta
 * i dati letti da Wikidata e i lavori a orario: la chiave segreta di Supabase non serve.
 */
export function appSecret(): string {
  const secret = process.env.APP_SECRET;
  if (!secret) throw new Error("Manca la variabile d'ambiente APP_SECRET: vedi .env.example.");
  return secret;
}
