/**
 * Riconosce i browser interni delle app di messaggistica e social, dove Google
 * può rifiutare l'accesso. Il risultato è indicativo: serve solo a mostrare un consiglio.
 */
export function isEmbeddedBrowser(userAgent: string): boolean {
  if (/FBAN|FBAV|Instagram|WhatsApp|Telegram|Line\//i.test(userAgent)) return true;
  if (/Android/.test(userAgent)) return /; wv\)/.test(userAgent);
  if (/iPhone|iPad/.test(userAgent)) return !/Safari\//.test(userAgent);
  return false;
}
