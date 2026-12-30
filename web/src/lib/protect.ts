// Edizioni concesse «protette» (es. contratto ISR, sez. II): il testo non deve restare in chiaro nei file scaricati
// né nella cache del browser usata per leggere senza connessione. I file dell'edizione (testo per libro e indice di
// ricerca) escono dal build cifrati con AES-GCM (Web Crypto) e il lettore li decifra solo in memoria.
// Formato: { "enc": base64(iv[12] + testo cifrato) }. Stesse funzioni nel build (Node) e nel browser.
// Nota: la chiave è nel codice, come in ogni lettore che funziona senza account; lo scopo (richiesto dai titolari)
// è che il testo non sia copiabile in blocco dalla cache o dagli strumenti del browser, non la segretezza assoluta.
const SALT = "biblo-protetto-v1";
const te = new TextEncoder();

async function keyFor(ed: string): Promise<CryptoKey> {
  const raw = await crypto.subtle.digest("SHA-256", te.encode(`${SALT}:${ed}`));
  return crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
}

const toB64 = (u: Uint8Array) => { let s = ""; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
const fromB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

/** cifra (nel build): IV ricavato dal contenuto, così lo stesso testo dà lo stesso file e la pubblicazione non lo ricarica */
export async function seal(ed: string, json: string): Promise<string> {
  const data = te.encode(json);
  const iv = new Uint8Array(await crypto.subtle.digest("SHA-256", data)).slice(0, 12);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await keyFor(ed), data));
  const out = new Uint8Array(12 + ct.length); out.set(iv); out.set(ct, 12);
  return JSON.stringify({ enc: toB64(out) });
}

/** decifra (nel browser) se il file è cifrato; altrimenti lo restituisce com'è */
export async function unseal<T = unknown>(ed: string, obj: any): Promise<T> {
  if (!obj || typeof obj.enc !== "string") return obj;
  const all = fromB64(obj.enc);
  const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: all.slice(0, 12) }, await keyFor(ed), all.slice(12));
  return JSON.parse(new TextDecoder().decode(pt));
}
