// Lingue dell'interfaccia tradotte sul dispositivo (file in public/i18n): si leggono al momento della compilazione.
// Solo lato server.
import fs from "node:fs";
import path from "node:path";

export interface XLang { code: string; name: string; status: string }

let cache: XLang[] | null = null;
export function extraLangs(): XLang[] {
  if (cache) return cache;
  const dir = path.resolve(process.cwd(), "public/i18n");
  cache = !fs.existsSync(dir) ? [] : fs.readdirSync(dir)
    .filter((f) => /^[a-z]{2,3}(-[A-Za-z]+)?\.json$/.test(f))
    .map((f) => { const p = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")); return { code: p.lang, name: p.name, status: p.status ?? "provisional" }; })
    .sort((a, b) => a.name.localeCompare(b.name));
  return cache;
}
