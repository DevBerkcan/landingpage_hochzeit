/* Läuft bei jedem Deploy: Verkaufsseiten aus seiten/, dazu die Muster-Einladung aus vorlage/ in jeder Farbwelt. */
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { FARBEN, faerbe } from "./lib/farben.mjs";

const lies = f => readFileSync(f, "utf8"), A = JSON.parse(lies("angaben.json"));
rmSync("dist", { recursive: true, force: true });
cpSync("seiten", "dist", { recursive: true });
for (const d of ["fonts", "musik", "fotos", "symbol.svg", "symbol.png"]) cpSync(`vorlage/${d}`, `dist/${d}`, { recursive: true });
writeFileSync("dist/angaben.js", `window.ANGABEN=${JSON.stringify(A).replace(/</g, "\\u003c")};`);

/* Vorschaubilder für WhatsApp brauchen eine volle Adresse. Google darf die Seiten erst zeigen, wenn der Anbieter eingetragen ist. */
const basis = process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "";
const fertig = ["name", "strasse", "ort", "email"].every(k => A.anbieter[k]);
const T = s => String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;"), N = A.anbieter;
const impressum = !fertig ? "<p>Die Angaben des Anbieters folgen.</p>" : (N.firma ? `<p>${T(A.marke)} ist ein Produkt von ${N.firmaseite ? `<a href="${T(N.firmaseite)}">${T(N.firma)}</a>` : T(N.firma)}.</p>` : "") +
  `<p>${[N.name, N.strasse, N.ort, "Deutschland"].map(T).join("<br>")}</p><p>E-Mail: <a href="mailto:${T(N.email)}">${T(N.email)}</a>` +
  (N.telefon ? `<br>Telefon: <a href="tel:${T(N.telefon.replace(/[^\d+]/g, ""))}">${T(N.telefon)}</a>` : "") + (N.ustid ? `<br>Umsatzsteuer-ID: ${T(N.ustid)}` : "") + "</p>";
for (const d of ["", "buchen/", "save-the-date/", "save-the-date/karte/"]) {
  let s = lies(`dist/${d}index.html`).replaceAll("%BASIS%", basis).replaceAll("%MARKE%", () => T(A.marke)).replaceAll("%STEUER%", () => T(A.steuerhinweis)).replaceAll("%IMPRESSUM%", () => impressum);
  if (fertig && !d.includes("karte")) s = s.replace('<meta name="robots" content="noindex">\n', "");
  writeFileSync(`dist/${d}index.html`, s);
}

/* Farbwelten der Verkaufsseite und Muster-Einladungen */
const setze = (s, muster, neu) => { if (!muster.test(s)) throw new Error(`In der Vorlage fehlt ${muster}`); return s.replace(muster, () => neu); };
for (const [f, [name]] of Object.entries(FARBEN)) {
  const ziel = `dist/farben/${f}`, muster = `dist/beispiel/${f}`, rein = (von, nach) => writeFileSync(nach, faerbe(lies(von), f).replace(/url\((\.\.\/)?fonts\//g, "url(/fonts/"));
  mkdirSync(ziel, { recursive: true }); mkdirSync(muster, { recursive: true });
  for (const d of ["start.css", "bilder/ecke.svg", "bilder/gruen.svg"]) rein(`seiten/${d}`, `${ziel}/${d.split("/").pop()}`);
  cpSync(`vorlage/vorschaubilder/${f}.jpg`, `${ziel}/vorschau.jpg`);
  for (const d of ["style.css", "app.js", "szenen.js", "symbol.svg"]) rein(`vorlage/${d}`, `${muster}/${d}`);
  writeFileSync(`${muster}/app.js`, setze(lies(`${muster}/app.js`), /Diese Einladung ist noch nicht mit einem Empfänger verbunden\. Es wurde nichts gesendet\./, "Das ist ein Muster. So sieht eine Antwort aus, gesendet wurde nichts."));
  let s = faerbe(lies("vorlage/index.html"), f).replaceAll('"fonts/', '"/fonts/').replace('"symbol.png"', '"/symbol.png"').replace('"rechtliches/"', '"/#anbieter"');
  s = setze(s, /<title>.*?<\/title>/, `<title>Muster einer Hochzeitseinladung in ${name}</title>`);
  s = setze(s, /<meta name="claude:search"[^>]*>\n/, "");
  s = setze(s, /<meta property="og:title"[^>]*>/, '<meta property="og:title" content="Ihr seid eingeladen">');
  s = setze(s, /<meta property="og:description"[^>]*>/, '<meta property="og:description" content="Öffnet den Umschlag. Dies ist ein Muster mit erfundenem Paar.">');
  s = setze(s, /<meta property="og:image"[^>]*>/, `<meta property="og:image" content="${basis}/farben/${f}/vorschau.jpg">`);
  s = setze(s, /<script src="config.js"><\/script>/, '<script src="/beispiel/config.js"></script>');
  writeFileSync(`${muster}/index.html`, s);
}
/* Gästeverwaltung zum Ausprobieren: zeigt immer die erfundenen Gäste aus demo.js */
cpSync("vorlage/verwaltung", "dist/beispiel/verwaltung", { recursive: true });
writeFileSync("dist/beispiel/verwaltung/verwaltung.js", lies("vorlage/verwaltung/verwaltung.js").replaceAll("../api.php", "../demo.json"));
writeFileSync("dist/beispiel/verwaltung/verwaltung.css", lies("vorlage/verwaltung/verwaltung.css").replaceAll("url(../fonts/", "url(/fonts/"));
writeFileSync("dist/beispiel/verwaltung/index.html", lies("vorlage/verwaltung/index.html").replace("../symbol.svg", "/symbol.svg"));
writeFileSync("dist/beispiel/demo.json", '{"demo":true,"fehler":"Muster"}');
console.log(`Gebaut: ${Object.keys(FARBEN).length} Farbwelten${fertig ? "" : ", Anbieter in angaben.json fehlt noch"}`);
