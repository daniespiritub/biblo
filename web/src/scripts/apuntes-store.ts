// Apunti: raccolta rapida di testi e note mentre si studia, condivisa da tutte le pagine e le schede del browser.
// Resta solo nel browser (localStorage); le altre schede si aggiornano con l'evento «storage».
export interface Clip {
  id: string;
  t: string;        // testo citato (vuoto per una nota libera)
  ref?: string;     // riferimento leggibile, per esempio «Giovanni 3,16»
  sig?: string;     // sigla dell'edizione
  lang?: string;    // lingua del testo (attributo lang)
  dir?: string;
  nd?: boolean;     // licenza senza modifiche: niente traduzione mostrata in Biblo
  url?: string;     // dove tornare
  note?: string;    // nota personale sul testo
  at: number;
}
export interface Apuntes { v: 1; items: Clip[]; memo: string }

export const KEY = "apuntes:v1";
export const EVT = "apuntes:change";
const empty = (): Apuntes => ({ v: 1, items: [], memo: "" });

export function loadA(): Apuntes {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || "null");
    if (s && s.v === 1 && Array.isArray(s.items)) return { ...empty(), ...s };
  } catch {}
  return empty();
}

export function updateA(fn: (a: Apuntes) => void): Apuntes {
  const a = loadA();
  fn(a);
  try { localStorage.setItem(KEY, JSON.stringify(a)); } catch {}
  window.dispatchEvent(new CustomEvent(EVT));   // la scheda corrente (le altre ricevono «storage»)
  return a;
}

export function addClips(list: Omit<Clip, "id" | "at">[]) {
  const now = Date.now();
  updateA((a) => {
    list.forEach((c, i) => a.items.push({ ...c, id: (now + i).toString(36) + Math.random().toString(36).slice(2, 6), at: now + i }));
  });
  window.dispatchEvent(new CustomEvent("apuntes:open"));
}
