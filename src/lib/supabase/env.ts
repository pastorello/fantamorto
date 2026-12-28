function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Manca la variabile d'ambiente ${name}: vedi .env.example.`);
  return value;
}

export function supabaseEnv() {
  return { url: required("SUPABASE_URL"), key: required("SUPABASE_PUBLISHABLE_KEY") };
}

/** Il browser non parla con Supabase: i cookie della sessione restano illeggibili dagli script. */
export const sessionCookieOptions = {
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
  path: "/",
} as const;
