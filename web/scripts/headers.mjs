// Dopo la build: per le edizioni concesse senza copia sul dispositivo («nessuna_copia» in data/sources.json)
// aggiunge a dist/_headers una regola no-store. Il service worker non salva le risposte no-store.
import fs from "node:fs";
const { sources } = JSON.parse(fs.readFileSync(new URL("../../data/build/sources.json", import.meta.url), "utf-8"));
const eds = sources.filter((s) => s.biblioteca && s.nessuna_copia).map((s) => s.id);
if (eds.length) {
  const file = new URL("../dist/_headers", import.meta.url);
  const rules = eds.map((id) => `/biblioteca/${id}/*\n  Cache-Control: no-store\n`).join("");
  fs.appendFileSync(file, `\n# Testi concessi senza copia sul dispositivo\n${rules}`);
}
console.log(`_headers: ${eds.length} edizioni senza copia locale`);
