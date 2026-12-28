// Ripartizione delle schede del lessico in file di dati (stessa funzione nel build e nel browser).
export const LEX_SHARDS = 256;
export function shardOf(id: string): number {
  let h = 5381;
  for (let i = 0; i < id.length; i++) h = ((h * 33) ^ id.charCodeAt(i)) >>> 0;
  return h % LEX_SHARDS;
}
