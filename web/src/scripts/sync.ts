// Copia di sicurezza e sincronizzazione dei dati personali, senza server e senza account.
//   - Copia completa: studio (note, evidenziazioni, segnalibri, quaderno, piano), Apuntes e disposizioni salvate
//     dello spazio di studio, in un solo file JSON. L'importazione unisce (le voci più recenti vincono).
//   - Sincronizzazione con un file (dove il browser lo permette: File System Access API, Chrome/Edge su computer):
//     si sceglie un file dentro la propria cartella di Google Drive, Dropbox o OneDrive; Biblo lo legge, unisce
//     e lo riscrive. Su un altro computer si sceglie lo stesso file. Biblo non vede né invia nulla altrove.
import { load, save, merge, type Store } from "./store";
import { loadA, KEY as AKEY, EVT as AEVT, type Apuntes, type Clip } from "./apuntes-store";

const DESK = "studio2";
export interface Bundle { app: "biblo"; v: 2; at: number; studio: Store; apuntes: Apuntes; desk?: { saved?: Record<string, unknown> } }

export function bundle(): Bundle {
  let desk: Bundle["desk"];
  try { const d = JSON.parse(localStorage.getItem(DESK) || "null"); if (d?.saved && Object.keys(d.saved).length) desk = { saved: d.saved }; } catch {}
  return { app: "biblo", v: 2, at: Date.now(), studio: load(), apuntes: loadA(), ...(desk ? { desk } : {}) };
}

/** Unisce un file (copia completa di Biblo, oppure il vecchio formato con solo lo studio). Restituisce quante voci. */
export function mergeBundle(data: any): number {
  if (!data || typeof data !== "object") throw new Error("bad");
  const studio: Partial<Store> = data.app === "biblo" ? data.studio : data;
  if (!studio || typeof studio !== "object") throw new Error("bad");
  const s = load();
  let n = merge(s, studio);
  save(s);
  if (data.app === "biblo") {
    const other = data.apuntes as Apuntes | undefined;
    if (other && Array.isArray(other.items)) {
      const a = loadA();
      const byId = new Map<string, Clip>(a.items.map((c) => [c.id, c]));
      for (const c of other.items) if (c && c.id && (!byId.has(c.id) || (c.at ?? 0) > (byId.get(c.id)!.at ?? 0))) { byId.set(c.id, c); n++; }
      a.items = [...byId.values()].sort((x, z) => (x.at ?? 0) - (z.at ?? 0));
      if (other.memo && other.memo !== a.memo) a.memo = a.memo ? (a.memo.includes(other.memo) ? a.memo : `${a.memo}\n\n${other.memo}`) : other.memo;
      try { localStorage.setItem(AKEY, JSON.stringify(a)); } catch {}
      window.dispatchEvent(new CustomEvent(AEVT));
    }
    const saved = data.desk?.saved;
    if (saved && typeof saved === "object") {
      try {
        const d = JSON.parse(localStorage.getItem(DESK) || "null");
        if (d && d.v === 2) { d.saved = { ...saved, ...(d.saved ?? {}) }; localStorage.setItem(DESK, JSON.stringify(d)); n += Object.keys(saved).length; }
      } catch {}
    }
  }
  return n;
}

export function download(lang: string) {
  const blob = new Blob([JSON.stringify(bundle(), null, 1)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `biblo-${lang === "en" ? "backup" : lang === "es" ? "copia" : "copia"}-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// ---------------------------------------------------------------- sincronizzazione con un file
export const canSyncFile = () => typeof (window as any).showSaveFilePicker === "function";
const DB = "biblo-sync", STORE = "h", LAST = "sync:last";

function idb<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((res, rej) => {
    const open = indexedDB.open(DB, 1);
    open.onupgradeneeded = () => open.result.createObjectStore(STORE);
    open.onerror = () => rej(open.error);
    open.onsuccess = () => {
      const tx = open.result.transaction(STORE, mode);
      const r = fn(tx.objectStore(STORE));
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    };
  });
}
export const getHandle = (): Promise<any | undefined> => idb("readonly", (s) => s.get("file")).catch(() => undefined);
const setHandle = (h: any) => idb("readwrite", (s) => s.put(h, "file"));
export const forget = async () => { await idb("readwrite", (s) => s.delete("file")).catch(() => {}); try { localStorage.removeItem(LAST); } catch {} };
export const lastSync = () => { try { return Number(localStorage.getItem(LAST) || 0); } catch { return 0; } };

/** Sceglie (o crea) il file di sincronizzazione. Va chiamata da un clic. */
export async function chooseFile(): Promise<boolean> {
  const h = await (window as any).showSaveFilePicker({ suggestedName: "biblo-sync.json", types: [{ description: "JSON", accept: { "application/json": [".json"] } }] }).catch(() => null);
  if (!h) return false;
  await setHandle(h);
  return true;
}

/** Permesso già concesso (senza chiedere)? */
export async function granted(h: any) { try { return (await h.queryPermission({ mode: "readwrite" })) === "granted"; } catch { return false; } }

/** Legge il file, unisce, lo riscrive. ask = può chiedere il permesso (solo dopo un clic). */
export async function syncNow(ask = false): Promise<{ ok: boolean; n?: number; why?: string }> {
  const h = await getHandle();
  if (!h) return { ok: false, why: "none" };
  if (!(await granted(h))) {
    if (!ask) return { ok: false, why: "perm" };
    try { if ((await h.requestPermission({ mode: "readwrite" })) !== "granted") return { ok: false, why: "perm" }; } catch { return { ok: false, why: "perm" }; }
  }
  try {
    const text = await (await h.getFile()).text();
    let n = 0;
    if (text.trim()) n = mergeBundle(JSON.parse(text));
    const w = await h.createWritable();
    await w.write(JSON.stringify(bundle()));
    await w.close();
    try { localStorage.setItem(LAST, String(Date.now())); } catch {}
    return { ok: true, n };
  } catch { return { ok: false, why: "io" }; }
}

/** Su ogni pagina: se c'è un file scelto e il permesso è già concesso, sincronizza in silenzio
 *  all'apertura e quando la scheda va in secondo piano. */
export function autoSync() {
  if (!canSyncFile() || !("indexedDB" in window)) return;
  let busy = false;
  const run = async () => { if (busy) return; busy = true; try { await syncNow(false); } finally { busy = false; } };
  getHandle().then((h) => { if (h) { void run(); document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") void run(); }); } });
}
