// Pannello dei canoni di Eusebio nel lettore: apre il modello della sezione e carica il testo dei paralleli.
import { rangeText } from "./ptext";

const panel = document.getElementById("epanel") as HTMLElement | null;
if (panel) {
  let current: string | null = null, opener: HTMLElement | null = null;
  const docked = () => document.documentElement.classList.contains("studio") && !!panel.closest(".sg-dock");
  // spazio di studio: la sezione di Eusebio che contiene il versetto attivo (l'ultima che inizia prima o sul versetto)
  const num = (s: string) => (s === "tit" ? 0 : parseFloat(s));
  ((window as any).__dock ??= {}).eus = (s: string) => {
    const bs = [...document.querySelectorAll<HTMLElement>(".eus[data-s]")].filter((b) => num(b.dataset.s!) <= num(s));
    const b = bs[bs.length - 1];
    if (b) open(b); else { panel.replaceChildren(); current = null; }
  };
  const ed = () => { try { return localStorage.getItem("xrpreview") || panel.dataset.ed!; } catch { return panel.dataset.ed!; } };
  const close = () => {
    panel.hidden = true; current = null;
    document.querySelectorAll(".row.eon").forEach((r) => r.classList.remove("eon"));
    opener?.focus({ preventScroll: true });
  };
  const open = (btn: HTMLElement) => {
    const tpl = document.getElementById("eus-" + btn.dataset.s) as HTMLTemplateElement | null;
    if (!tpl) return;
    if (!docked()) document.querySelectorAll<HTMLElement>(".xrpanel").forEach((p) => { if (p !== panel && !p.hidden) p.querySelector<HTMLElement>(".wc-close,[data-close]")?.click(); });
    opener = btn; current = btn.dataset.s!;
    document.querySelectorAll(".row.eon").forEach((r) => r.classList.remove("eon"));
    btn.closest(".row")?.classList.add("eon");
    panel.replaceChildren(tpl.content.cloneNode(true));
    panel.querySelector<HTMLElement>("[data-close]")!.onclick = close;
    panel.hidden = false; panel.scrollTop = 0;
    const e = ed();
    panel.querySelectorAll<HTMLElement>("li[data-p]").forEach((li) => {
      const [g, c1, v1, c2, v2] = JSON.parse(li.dataset.p!);
      const p = li.querySelector<HTMLElement>(".xp")!;
      p.textContent = panel.dataset.loading!;
      if (e === "sblgnt") p.lang = "grc";
      rangeText(e, g, c1, v1, c2, v2, 12).then((vs) => { p.textContent = vs.map((v) => `${v.n} ${v.t}`).join(" ") || "—"; });
    });
    if (!docked()) panel.querySelector<HTMLElement>("[data-close]")!.focus({ preventScroll: true });
  };
  document.addEventListener("click", (ev) => {
    const b = (ev.target as HTMLElement).closest<HTMLElement>(".eus");
    if (b) { ev.preventDefault(); current === b.dataset.s && !panel.hidden && !docked() ? close() : open(b); return; }
    if (!panel.hidden && !docked() && !ev.composedPath().includes(panel)) close();
  });
  document.addEventListener("keydown", (ev) => { if (ev.key === "Escape" && !panel.hidden && !docked()) close(); });
}
