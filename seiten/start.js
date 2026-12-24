/* Gemeinsames für alle Verkaufsseiten. Namen, Datum und Farbe wandern in der Adresse mit, gespeichert wird im Browser nichts. */
{
const $ = id => document.getElementById(id), Q = new URLSearchParams(location.search);
const START = document.currentScript.src.replace(/start\.js.*$/, ""), A = window.ANGABEN, PREISE = A.preise;
const FARBEN = {"olive":["Olivgrün"],"rosa":["Altrosa"],"beere":["Beere"],"terrakotta":["Terrakotta"],"champagner":["Champagner"],"blau":["Rauchblau"],"lavendel":["Lavendel"]};
const HEX = {"olive":"#676c31","rosa":"#975562","beere":"#a7466e","terrakotta":"#9c553b","champagner":"#7d643b","blau":"#4a6a90","lavendel":"#755d94"};
const S = { v1: (Q.get("v1") || "").slice(0, 30), v2: (Q.get("v2") || "").slice(0, 30), am: /^\d{4}-\d\d-\d\d$/.test(Q.get("am")) ? Q.get("am") : "", farbe: FARBEN[Q.get("farbe")] ? Q.get("farbe") : "olive" };
const QUELLE = ["utm_source", "utm_campaign"].map(k => Q.get(k)).filter(Boolean).join(" / ").slice(0, 120);
const heute = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
const datum = (d, o = { day: "numeric", month: "long", year: "numeric" }) => d ? new Date(d + "T12:00:00").toLocaleDateString("de-DE", o) : "";
const euro = n => `${Number(n).toLocaleString("de-DE")} €`;

const api = async (a, d) => {
  const r = await fetch(`${START}api/anfrage/${a ? `?a=${a}` : ""}`, d ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(d) } : {}), j = await r.json().catch(() => ({}));
  if (!r.ok || j.fehler) throw new Error(j.fehler || "Das hat nicht geklappt. Bitte versucht es gleich noch einmal."); return j;
};
/* Hängt Namen, Datum, Farbe und Herkunft an eine Adresse */
const mit = href => {
  const u = new URL(href, location.href), muster = u.pathname === "/beispiel/";
  if (muster) u.pathname += `${S.farbe}/`;
  for (const [k, v] of Object.entries(S)) if (v && k !== "farbe" || k === "farbe" && !muster && v !== "olive") u.searchParams.set(k, v);
  if (!muster) for (const k of ["utm_source", "utm_campaign"]) if (Q.get(k)) u.searchParams.set(k, Q.get(k));
  return u.href;
};

/* ---------- Umschlag ---------- */
const LEER = new URL("bilder/gruen.svg", START).href;
const umschlag = b => {
  b.className = "umschlag"; b.type = "button"; b.setAttribute("aria-label", "Umschlag öffnen");
  b.innerHTML = `<span class="back"></span><span class="card"><i></i><b></b><i></i><small></small></span>
<svg class="pocket" viewBox="0 0 560 380" preserveAspectRatio="none" aria-hidden="true"><path class="u1" d="M0 0 290 205 0 380Z"/><path class="u2" d="M560 0 270 205 560 380Z"/><path class="u3" d="M0 380 262 180q18-13 36 0L560 380Z"/><path class="u4" d="M0 380 262 180q18-13 36 0L560 380"/></svg>
<span class="flap"><svg viewBox="0 0 560 240" preserveAspectRatio="none" aria-hidden="true"><path class="u5" d="M0 0H560L300 230q-20 16-40 0Z"/><path class="u6" d="M0 0 260 230q20 16 40 0L560 0"/></svg><svg class="in" viewBox="0 0 560 240" preserveAspectRatio="none" aria-hidden="true"><g transform="matrix(1 0 0 -1 0 240)"><path class="u2" d="M0 0H560L300 230q-20 16-40 0Z"/><path class="u7" d="M34 0H526L296 206q-16 13-32 0Z"/></g></svg></span>
<span class="seal"><img data-farbe="gruen.svg" src="${LEER}" alt=""><svg viewBox="-60 -60 120 120" aria-hidden="true"><path fill="#a88436" d="M52 6C55 24 41 30 34 41 24 55 10 48-4 54-22 58-30 45-41 35-56 25-51 10-55-5-56-23-42-29-35-41-25-55-9-50 4-54 23-57 31-44 42-34 55-24 49-9 52 6Z"/><circle r="39" fill="#c4a052"/><path fill="none" stroke="#e6cd8c" stroke-width="2.5" d="M-38-8A39 39 0 0 1 8-38"/><path fill="none" stroke="#856524" stroke-width="2.5" d="M38 8A39 39 0 0 1-8 38"/></svg><b></b></span>`;
  const [oben, unten] = b.querySelectorAll(".card i"), namen = b.querySelector(".card b"), satz = b.querySelector("small"), initialen = b.querySelector(".seal b");
  b.onclick = () => { const auf = b.classList.toggle("auf"); b.setAttribute("aria-label", auf ? "Umschlag schließen" : "Umschlag öffnen"); b.dispatchEvent(new CustomEvent("auf", { detail: auf })); };
  return (titel, v1, v2, zeile, mehr = "") => {
    oben.textContent = titel; namen.textContent = `${v1} & ${v2}`; namen.className = (v1 + v2).length > 16 ? "lang" : ""; unten.textContent = zeile; satz.textContent = mehr;
    initialen.textContent = `${[...v1][0]?.toUpperCase() || ""}&${[...v2][0]?.toUpperCase() || ""}`;
  };
};

/* ---------- Farbwelt: färbt die ganze Seite ---------- */
const hoerer = [];
const thema = f => {
  S.farbe = f;
  const alt = document.querySelector("link[data-thema]"), url = new URL(`farben/${f}/start.css`, START).href;
  if (alt?.href !== url && !(f === "olive" && !alt)) {
    const l = Object.assign(document.createElement("link"), { rel: "stylesheet", href: url }); l.dataset.thema = f;
    l.onload = () => document.querySelectorAll("link[data-thema]").forEach(x => { if (x !== l && x.compareDocumentPosition(l) & 4) x.remove(); });
    document.head.append(l);
  }
  document.querySelectorAll("img[data-farbe]").forEach(i => i.src = new URL(`farben/${f}/${i.dataset.farbe}`, START).href);
};
const melde = () => { document.querySelectorAll("a[data-mit]").forEach(a => { a.dataset.ziel ??= a.getAttribute("href"); a.href = mit(a.dataset.ziel); }); hoerer.forEach(f => f()); };
const farbwahl = feld => {
  feld.insertAdjacentHTML("beforeend", Object.entries(FARBEN).map(([k, [n]]) => `<label title="${n}"><input type="radio" name="farbe" value="${k}" aria-label="${n}"${k === S.farbe ? " checked" : ""}><span style="background:${HEX[k]}"></span></label>`).join(""));
  feld.onchange = e => { thema(e.target.value); melde(); };
};
/* Eingabefelder mit data-s füllen und mitlesen */
document.querySelectorAll("[data-s]").forEach(e => {
  const k = e.dataset.s; e.value = S[k]; if (e.type === "date") { e.min = heute(); e.max = "2099-12-31"; }
  e.addEventListener("input", () => { S[k] = e.value.trim(); document.querySelectorAll(`[data-s=${k}]`).forEach(x => { if (x !== e) x.value = e.value; }); melde(); });
});
document.querySelectorAll(".menue a").forEach(a => a.addEventListener("click", () => a.closest("details").open = false));

/* ---------- Preise, Name und Anbieter aus angaben.json ---------- */
document.querySelectorAll("[data-marke]").forEach(e => { e.textContent = A.marke + " "; if (A.zusatz) e.append(Object.assign(document.createElement("small"), { textContent: A.zusatz })); });
document.querySelectorAll("[data-preis]").forEach(e => e.textContent = euro(PREISE[e.dataset.preis]));
{
  const n = A.anbieter, tel = (n.telefon || "").replace(/[^\d+]/g, "").replace(/^(\+|00)/, "").replace(/^0/, "49");
  if ($("wer")) $("wer").textContent = [n.name, n.strasse, n.ort, n.email, n.telefon].filter(Boolean).join(", ") || "Die Angaben des Anbieters folgen.";
  if ($("chat") && tel.length > 6) { $("chat").href = `https://wa.me/${tel}?text=${encodeURIComponent("Hallo, wir interessieren uns für eine digitale Hochzeitseinladung.")}`; $("chat").hidden = false; }
}
/* Formular absenden, Fehler darunter zeigen */
const formular = (f, tu) => f.onsubmit = async e => {
  e.preventDefault(); const b = f.querySelector("button:not([type=button])"), x = f.querySelector(".err"); b.disabled = true; x.textContent = "";
  try { await tu(); } catch (y) { x.textContent = y.message; } b.disabled = false;
};
thema(S.farbe); addEventListener("DOMContentLoaded", melde);
window.VERKAUF = { $, Q, S, QUELLE, FARBEN, PREISE, START, datum, euro, api, umschlag, thema, melde, hoerer, farbwahl, formular };
}
