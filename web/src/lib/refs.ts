// Riconoscimento dei riferimenti biblici scritti a mano ("Gv 3,16", "Juan 3:16-18", "1 Cor 13", "Salmo 23").
// Abbreviazioni italiane (CEI) e spagnole (Reina-Valera) insieme: una nota può citare in entrambe le lingue.
// Le chiavi sono senza accenti, punti né spazi; i libri numerati iniziano con la cifra (1sam, 2re…).

// osis, capitoli, alias
const TABLE = `Gen 50 gen gn genesi genesis
Exod 40 es eso esodo ex exodo
Lev 27 lv lev levitico
Num 36 nm num numeri numeros
Deut 34 dt deut deuteronomio
Josh 24 gs gios giosue jos josue
Judg 21 gdc giud giudici jue jc jueces
Ruth 4 rt rut
1Sam 31 1sam 1sm 1s 1samuele 1samuel
2Sam 24 2sam 2sm 2s 2samuele 2samuel
1Kgs 22 1re 1r 1rg 1rey 1reyes
2Kgs 25 2re 2r 2rg 2rey 2reyes
1Chr 29 1cr 1cro 1cron 1cronache 1cronicas
2Chr 36 2cr 2cro 2cron 2cronache 2cronicas
Ezra 10 esd esdra esdras
Neh 13 ne neh neemia nehemias
Esth 16 est ester
Job 42 gb giobbe jb job
Ps 151 sal sl salmi salmo salmos
Prov 31 pr prov proverbi proverbios
Eccl 12 qo qoelet qohelet ecclesiaste ec ecl eclesiastes
Song 8 ct cant cantico cantici cnt cantar cantares
Isa 66 is isa isaia isaias
Jer 52 ger geremia jr jer jeremias
Lam 5 lam lamentazioni lm lamentaciones
Ezek 48 ez ezechiele ezequiel
Dan 14 dn dan daniele daniel
Hos 14 os osea oseas
Joel 3 gl gioele jl joel
Amos 9 am amos
Obad 1 abd abdia abdias
Jonah 4 gio giona jon jonas
Mic 7 mi mic michea miq miqueas
Nah 3 na naum nah nahum
Hab 3 ab abacuc hab habacuc
Zeph 3 sof sofonia sofonias
Hag 2 ag aggeo hag hageo
Zech 14 zc zac zaccaria zacarias
Mal 4 ml mal malachia malaquias
Tob 14 tb tob tobia tobias
Jdt 16 gdt giuditta jdt judit
Wis 19 sap sapienza sab sabiduria
Sir 51 sir siracide siracida eclo ecclesiastico eclesiastico
Bar 6 bar baruc
1Macc 16 1mac 1mc 1maccabei 1macabeos
2Macc 15 2mac 2mc 2maccabei 2macabeos
1Esd 9 1esd
2Esd 16 2esd
3Macc 7 3mac 3mc 3maccabei 3macabeos
4Macc 18 4mac 4mc 4maccabei 4macabeos
Matt 28 mt matteo mateo
Mark 16 mc mr marco marcos
Luke 24 lc luca lucas
John 21 gv giovanni jn juan
Acts 28 at atti hch hechos
Rom 16 rm rom romani ro romanos
1Cor 16 1cor 1co 1corinzi 1corintios
2Cor 13 2cor 2co 2corinzi 2corintios
Gal 6 gal ga galati galatas
Eph 6 ef efesini efesios
Phil 4 fil filippesi flp filipenses
Col 4 col colossesi colosenses
1Thess 5 1ts 1tess 1tessalonicesi 1tes 1tesalonicenses
2Thess 3 2ts 2tess 2tessalonicesi 2tes 2tesalonicenses
1Tim 6 1tm 1tim 1ti 1timoteo
2Tim 4 2tm 2tim 2ti 2timoteo
Titus 3 tt tit tito
Phlm 1 fm flm filemone filemon
Heb 13 eb ebrei he heb hebreos
Jas 5 gc giacomo stg sant santiago
1Pet 5 1pt 1p 1pe 1pietro 1pedro
2Pet 3 2pt 2p 2pe 2pietro 2pedro
1John 5 1gv 1jn 1giovanni 1juan
2John 1 2gv 2jn 2giovanni 2juan
3John 1 3gv 3jn 3giovanni 3juan
Jude 1 gd giuda jds jud judas
Rev 22 ap apoc apocalisse apocalipsis`;

const ALIAS = new Map<string, string>();
export const CHAPTERS: Record<string, number> = {};
for (const line of TABLE.split("\n")) {
  const [osis, n, ...al] = line.trim().split(/\s+/);
  CHAPTERS[osis] = +n;
  for (const a of al) ALIAS.set(a, osis);
}

// abbreviazioni che sono anche parole comuni: valgono solo con capitolo E versetto ("Es 3,14", non "Es 3")
const AMBIG = new Set(["es", "he", "mi", "os", "is", "am", "ne", "na", "ab", "at", "ag", "ga", "ro", "ec", "ex", "ap", "gio", "sal", "est", "col", "mal", "rut", "job", "dan", "jon"]);

export const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export interface Ref {
  osis: string; c: number; v?: number; v2?: number;
  start: number; end: number;           // posizione nel testo
  text: string;                         // testo originale riconosciuto
}

/** Chiave stabile nella griglia standard: "John.3.16" (o "John.3" per un capitolo intero). */
export const refKey = (r: Pick<Ref, "osis" | "c" | "v" | "v2">) => `${r.osis}.${r.c}${r.v ? "." + r.v + (r.v2 ? "-" + r.v2 : "") : ""}`;

// [numero] nome [.] capitolo [, : versetto [- versetto]]
// i numeri romani vogliono uno spazio ("I Re 19", "II Cor 5"): "Is 43,10" è Isaia, non "I s"
const RE = /(?<![\p{L}\p{N}])(?:([123])\s?(?:[°ºª]\s?)?|(I{1,3})(?:\s|[°ºª]\s?))?(\p{L}[\p{L}]{0,15})\.?\s?(\d{1,3})(?:\s?[,:]\s?(\d{1,3})(?:\s?[-–]\s?(\d{1,3}))?)?(?![\p{L}\d])/gu;

export function findRefs(text: string): Ref[] {
  const out: Ref[] = [];
  RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = RE.exec(text))) {
    const [whole, arab, roman, name, cs, vs, v2s] = m;
    const numRaw = arab ?? roman;
    // se il candidato non è un riferimento, si riprova dalla parola seguente (non dopo tutto il candidato)
    RE.lastIndex = m.index + 1;
    const num = numRaw ? ({ I: "1", II: "2", III: "3" } as Record<string, string>)[numRaw] ?? numRaw : "";
    const key = num + norm(name);
    const osis = ALIAS.get(key);
    if (!osis) continue;
    const short = norm(name).length <= 3 && !num;
    // abbreviazioni brevi solo con maiuscola iniziale ("Gv 3,16", non "gv 3,16" in mezzo a una frase)
    if (short && name[0] !== name[0].toUpperCase()) continue;
    if (!vs && AMBIG.has(key)) continue;
    const c = +cs;
    // un libro di un solo capitolo citato come "Giuda 5" indica il versetto
    const single = CHAPTERS[osis] === 1 && !vs;
    if (c < 1 || (!single && c > CHAPTERS[osis])) continue;
    const v = vs ? +vs : undefined, v2 = v2s ? +v2s : undefined;
    if (v === 0 || (v2 && v && v2 <= v)) continue;
    out.push({
      osis, c: single ? 1 : c, v: single ? c : v, v2: single ? undefined : v2,
      start: m.index, end: m.index + whole.length, text: whole,
    });
    RE.lastIndex = m.index + whole.length;
  }
  return out;
}
