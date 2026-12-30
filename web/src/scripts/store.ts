// Archivio locale dello studio personale. Tutto resta nel browser (localStorage), nessun server.
// I riferimenti usano la griglia standard (OSIS.capitolo.riga): valgono per tutte le edizioni allineate.

export interface Note { t: string; h?: string; tags: string[]; upd: number }   // t: testo semplice; h: HTML ripulito (se formattata)
/** Pagina del quaderno: voce di diario (k "d", con data) o pagina di un quaderno tematico (k "t", con nb). */
export interface Page { id: string; k: "d" | "t"; title: string; h: string; t: string; date?: string; nb?: string; tags: string[]; created: number; upd: number }
export interface Notebook { name: string; created: number; upd?: number }
export interface Store {
  v: 1;
  hl: Record<string, string>;            // ref -> colore
  notes: Record<string, Note>;           // ref -> nota
  bm: Record<string, number>;            // ref -> data di aggiunta
  labels: Record<string, string>;        // colore -> nome scelto dall'utente
  plan?: { id: string; start: string; done: number[] };   // piano di lettura in corso
  pages: Record<string, Page>;           // quaderno: diario e pagine tematiche
  nbs: Record<string, Notebook>;         // quaderni tematici
  wh?: Record<string, Record<string, string>>;   // parole evidenziate: "edizione|OSIS.cap.riga|numero proprio" -> {indice parola: colore}
}

const KEY = "studio:v1";
const empty = (): Store => ({ v: 1, hl: {}, notes: {}, bm: {}, labels: {}, pages: {}, nbs: {} });
export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

export function load(): Store {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || "null");
    if (s && s.v === 1) return { ...empty(), ...s };
  } catch {}
  return empty();
}

export function save(s: Store): boolean {
  try { localStorage.setItem(KEY, JSON.stringify(s)); return true; } catch { return false; }
}

export function update(fn: (s: Store) => void): Store {
  const s = load();
  fn(s);
  save(s);
  return s;
}

export const allTags = (s: Store) =>
  [...new Set([...Object.values(s.notes), ...Object.values(s.pages)].flatMap((n) => n.tags))].sort((a, z) => a.localeCompare(z));

/** Unisce un archivio importato a quello esistente (le voci importate più recenti vincono). */
export function merge(into: Store, other: Partial<Store>): number {
  let n = 0;
  for (const [r, c] of Object.entries(other.hl ?? {})) { into.hl[r] = c; n++; }
  for (const [r, note] of Object.entries(other.notes ?? {})) {
    if (!into.notes[r] || (note.upd ?? 0) >= into.notes[r].upd) {
      into.notes[r] = { t: note.t ?? "", tags: note.tags ?? [], upd: note.upd ?? Date.now(), ...(note.h ? { h: note.h } : {}) }; n++;
    }
  }
  for (const [id, nb] of Object.entries(other.nbs ?? {})) {
    if (!into.nbs[id] || (nb.upd ?? nb.created ?? 0) >= (into.nbs[id].upd ?? into.nbs[id].created)) { into.nbs[id] = nb; n++; }
  }
  for (const [id, p] of Object.entries(other.pages ?? {})) {
    if (p && typeof p.h === "string" && (!into.pages[id] || (p.upd ?? 0) >= into.pages[id].upd)) { into.pages[id] = { ...p, tags: p.tags ?? [] }; n++; }
  }
  for (const [r, d] of Object.entries(other.bm ?? {})) { into.bm[r] = d; n++; }
  for (const [k, w] of Object.entries(other.wh ?? {})) { if (w && typeof w === "object") { into.wh = into.wh ?? {}; into.wh[k] = { ...(into.wh[k] ?? {}), ...w }; n++; } }
  Object.assign(into.labels, other.labels ?? {});
  if (other.plan && !into.plan) { into.plan = other.plan; n++; }
  return n;
}

export const KEY_NAME = KEY;
