// Aiuto di traduzione automatica per chi studia: NON è una traduzione della Bibbia.
// Prima prova il traduttore integrato nel browser (funziona sul dispositivo, non invia nulla); altrimenti offre
// un collegamento a Google Translate, servizio esterno, che si apre solo se l'utente lo sceglie.
// Per i testi con licenza «senza modifiche» non si mostra la traduzione dentro Biblo: resta solo il collegamento esterno.

type UI = "it" | "es" | "en";
const T = {
  it: { here: "Traduci qui (nel browser)", working: "Traduzione in corso…", ext: "Apri in Google Translate ↗", extNote: "servizio esterno: il testo del versetto viene inviato a Google",
        warn: "Traduzione automatica di aiuto, non è una Bibbia: può sbagliare proprio nei punti importanti. Per citare, usa una traduzione vera.",
        nd: "La licenza di questa edizione non permette di mostrarne traduzioni dentro Biblo.", fail: "Il traduttore del browser non è disponibile qui (lingua non supportata o modello assente): usa Google Translate.", approx: "Greco antico: il traduttore usa il greco moderno, il risultato è approssimativo.",
        download: "Il browser sta scaricando il modello di traduzione…" },
  es: { here: "Traducir aquí (en el navegador)", working: "Traduciendo…", ext: "Abrir en Google Translate ↗", extNote: "servicio externo: el texto del versículo se envía a Google",
        warn: "Traducción automática de ayuda, no es una Biblia: puede equivocarse justo en los puntos importantes. Para citar, usa una traducción de verdad.",
        nd: "La licencia de esta edición no permite mostrar traducciones dentro de Biblo.", fail: "El traductor del navegador no está disponible aquí (idioma no admitido o modelo ausente): usa Google Translate.", approx: "Griego antiguo: el traductor usa el griego moderno, el resultado es aproximado.",
        download: "El navegador está descargando el modelo de traducción…" },
  en: { here: "Translate here (in the browser)", working: "Translating…", ext: "Open in Google Translate ↗", extNote: "external service: the verse text is sent to Google",
        warn: "Machine translation as a study aid, not a Bible: it can be wrong precisely where it matters. To quote, use a real translation.",
        nd: "The license of this edition does not allow showing translations of it inside Biblo.", fail: "The browser translator is not available here (unsupported language or missing model): use Google Translate.", approx: "Ancient Greek: the translator uses modern Greek, so the result is approximate.",
        download: "The browser is downloading the translation model…" },
};

// codici di lingua delle edizioni (ISO 639-1/639-3) -> codici dei traduttori
const ISO3: Record<string, string> = { spa: "es", ita: "it", eng: "en", fra: "fr", deu: "de", por: "pt", rus: "ru", tha: "th", lat: "la", heb: "he", ell: "el", arb: "ar", nld: "nl", pol: "pl", ron: "ro", ukr: "uk", zho: "zh", cmn: "zh" };
export function baseLang(l: string) {
  const b = (l || "").split("-")[0].toLowerCase();
  return ISO3[b] ?? b;
}
const googleCode = (l: string) => ({ he: "iw", hbo: "iw", grc: "el", syr: "auto", cop: "auto", got: "auto", cu: "auto", gez: "auto", lzh: "zh-TW" } as Record<string, string>)[l] ?? l;
const deviceCode = (l: string) => ({ hbo: "he", grc: "", la: "", syr: "", cop: "", got: "", cu: "", gez: "", lzh: "zh" } as Record<string, string>)[l] ?? l;

/** true se il testo è in una lingua diversa da quella dell'interfaccia */
// lingua in cui l'utente legge l'interfaccia (anche una lingua tradotta sul dispositivo, scripts/xlang.ts)
const shown = (ui: UI) => document.documentElement.dataset.xl || ui;
export const needsHelp = (lang: string, ui: UI) => { const b = baseLang(lang); return !!b && b !== baseLang(shown(ui)); };

/** Blocco con i comandi di traduzione per un testo */
export function translateBox(text: string, lang: string, ui: UI, nd = false): HTMLElement {
  const t = T[ui], src = baseLang(lang), to = shown(ui);
  const box = document.createElement("div"); box.className = "tr-box";
  const row = document.createElement("div"); row.className = "tr-row";
  const out = document.createElement("p"); out.className = "tr-out"; out.hidden = true; out.lang = to;
  const note = (msg: string) => { const p = document.createElement("p"); p.className = "tr-note"; p.textContent = msg; box.append(p); };

  const dev = deviceCode(src);
  const api = (self as any).Translator;
  if (!nd && api && dev) {
    const b = document.createElement("button"); b.type = "button"; b.className = "linkbtn"; b.textContent = t.here;
    b.onclick = async () => {
      b.disabled = true; out.hidden = false; out.textContent = t.working;
      // il traduttore del browser può non rispondere (modello assente): dopo un tempo massimo si rinuncia
      const limit = <X>(p: Promise<X>, ms: number) => Promise.race([p, new Promise<never>((_, rej) => setTimeout(() => rej(new Error("timeout")), ms))]);
      try {
        const opts = { sourceLanguage: dev, targetLanguage: to };
        const av = await limit(api.availability(opts), 8000);
        if (av === "unavailable") throw new Error("na");
        if (av !== "available") out.textContent = t.download;
        const tr: any = await limit(api.create(opts), av === "available" ? 15000 : 120000);
        const res = await limit(tr.translate(text), 20000);
        out.setAttribute("translate", "no"); out.textContent = res;   // risultato: non si ritraduce
      } catch { out.removeAttribute("translate"); out.textContent = t.fail; b.remove(); }
    };
    row.append(b);
  }
  const a = document.createElement("a"); a.className = "ext"; a.target = "_blank"; a.rel = "noopener noreferrer";
  a.href = `https://translate.google.com/?sl=${googleCode(src)}&tl=${to}&op=translate&text=${encodeURIComponent(text.slice(0, 4500))}`;
  a.textContent = t.ext; a.title = t.extNote;
  row.append(a);
  box.append(row, out);
  if (src === "grc") note(t.approx);
  if (nd) note(t.nd);
  note(t.warn);
  return box;
}
