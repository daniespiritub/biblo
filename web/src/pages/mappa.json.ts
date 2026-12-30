// Base cartografica delle mappe dei luoghi (Natural Earth, pubblico dominio; pipeline: geo.py), scaricata alla prima mappa aperta.
import { basemap } from "../lib/data";

export function GET() {
  return new Response(basemap(), { headers: { "Content-Type": "application/json" } });
}
