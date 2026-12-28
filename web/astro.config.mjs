import { defineConfig } from "astro/config";

export default defineConfig({
  // Sito interamente statico: nessun server necessario per leggere.
  output: "static",
  trailingSlash: "always",
  build: { format: "directory" },
});
