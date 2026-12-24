/*
 * Anfragen von der Verkaufsseite annehmen und unter /anfragen/ verwalten.
 *   DATABASE_URL        Postgres, setzt Vercel beim Verbinden der Datenbank selbst. Die Tabellen legen sich selbst an.
 *   ANFRAGEN_PASSWORT   Zugang zu /anfragen/, mindestens 12 Zeichen
 *   SMTP_SERVER, SMTP_PASSWORT  freiwillig: jede Anfrage zusätzlich per E-Mail an anbieter.email aus angaben.json.
 *                       SMTP_SERVER ist Name oder Name:Port (sonst 465). Weicht das Postfach ab: SMTP_NUTZER
 *   GENTLESUITE_API_KEY freiwillig: jede Anfrage zusätzlich als Kunde und Verkaufschance in GentleSuite anlegen (Schlüssel gsk_…)
 */
import pg from "pg";
import { waitUntil } from "@vercel/functions";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { readFileSync } from "node:fs";
import { FARBEN } from "../lib/farben.mjs";

const ANGABEN = JSON.parse(readFileSync(new URL("../angaben.json", import.meta.url), "utf8"));
const PAKETE = { selbst: "Selbst gestaltet", rundum: "Für euch eingerichtet", eigen: "Ganz eigen" }, TAG = 864e5;
const env = process.env, db = () => env.DATABASE_URL || env.POSTGRES_URL;
class Fehler extends Error { constructor(text, code = 400) { super(text); this.code = code; } }
const fehler = (text, code) => { throw new Fehler(text, code); };
const json = (daten, status = 200, cookie) => Response.json(daten, { status, headers: { "Cache-Control": "no-store", ...(cookie ? { "Set-Cookie": cookie } : {}) } });

let pool, bereit;
const frage = async (sql, p = []) => {
  if (!db()) fehler("Das Formular ist noch nicht eingerichtet. Bitte versucht es später noch einmal.", 503);
  pool ??= new pg.Pool({ connectionString: db(), max: 3, idleTimeoutMillis: 5000, connectionTimeoutMillis: 9000 }).on("error", e => console.error("Datenbank:", e.message));
  bereit ??= pool.query(`BEGIN; SELECT pg_advisory_xact_lock(714202);
    CREATE TABLE IF NOT EXISTS verkauf_anfragen(id SERIAL PRIMARY KEY, vorname1 TEXT NOT NULL, vorname2 TEXT NOT NULL, email TEXT NOT NULL, telefon TEXT NOT NULL, feier TEXT NOT NULL,
      paket TEXT NOT NULL, farbe TEXT NOT NULL, domain BOOLEAN NOT NULL, nachricht TEXT NOT NULL, quelle TEXT NOT NULL, erledigt BOOLEAN NOT NULL DEFAULT false, angelegt TIMESTAMPTZ NOT NULL DEFAULT now());
    ALTER TABLE verkauf_anfragen ADD COLUMN IF NOT EXISTS crm TEXT NOT NULL DEFAULT '';
    CREATE TABLE IF NOT EXISTS verkauf_versuche(art TEXT NOT NULL, wer TEXT NOT NULL, zeit TIMESTAMPTZ NOT NULL DEFAULT now());
    CREATE TABLE IF NOT EXISTS verkauf_salz(id INTEGER PRIMARY KEY, salz TEXT NOT NULL);
    INSERT INTO verkauf_salz VALUES(1,'${randomBytes(16).toString("hex")}') ON CONFLICT DO NOTHING; COMMIT`).catch(e => { bereit = null; throw e; });
  await bereit; return (await pool.query(sql, p)).rows;
};
/* Bremse gegen Spam und Passwortraten. IP nur als Prüfwert, höchstens eine Stunde lang. */
const bremse = async (art, wieviele, ip) => {
  const wer = createHmac("sha256", (await frage("SELECT salz FROM verkauf_salz"))[0].salz).update(ip).digest("hex");
  await frage("DELETE FROM verkauf_versuche WHERE zeit < now() - interval '1 hour'");
  await frage("INSERT INTO verkauf_versuche(art,wer) VALUES($1,$2)", [art, wer]);
  if ((await frage("SELECT count(*)::int AS n FROM verkauf_versuche WHERE art=$1 AND wer=$2", [art, wer]))[0].n > wieviele) fehler("Zu viele Versuche. Bitte in einer Stunde noch einmal probieren.", 429);
};

const text = (v, max) => typeof v === "string" ? [...v.replace(/[\0-\x08\x0b-\x1f\x7f]/g, "").trim()].slice(0, max).join("") : "";
const zeile = (v, max) => text(v, max).replace(/\s+/g, " ");
const mailadresse = v => /^[A-Za-z0-9_%+-]+(\.[A-Za-z0-9_%+-]+)*@([A-Za-z0-9-]+\.)+[A-Za-z]{2,}$/.test(v) ? v : "";

/* E-Mail von eurem Postfach an euch selbst */
const sende = async (subject, text, replyTo) => {
  const an = mailadresse(ANGABEN.anbieter.email), user = mailadresse(env.SMTP_NUTZER || an), [host, port = "465"] = (env.SMTP_SERVER || "").split(":");
  if (!an || !user || !host || !env.SMTP_PASSWORT) fehler("Tragt in Vercel zuerst SMTP_SERVER und SMTP_PASSWORT ein und stoßt den Deploy neu an.");
  const { createTransport } = await import("nodemailer");
  await createTransport({ host, port: +port, secure: port === "465", requireTLS: true, auth: { user, pass: env.SMTP_PASSWORT }, connectionTimeout: 6000, greetingTimeout: 6000, socketTimeout: 8000 })
    .sendMail({ from: { name: ANGABEN.marke, address: user }, to: an, replyTo, subject, text });
  return an;
};

/* GentleSuite: Schnittstelle „hub“, beschrieben im Repo Gentle.Suite unter docs/gentlehub-integration.md */
const suite = async (pfad, daten) => {
  const key = (env.GENTLESUITE_API_KEY || "").trim();
  if (!key) fehler("Tragt in Vercel zuerst GENTLESUITE_API_KEY ein und stoßt den Deploy neu an.");
  let r, d;
  try {
    // der Server darf nach einer Pause lange zum Aufwachen brauchen
    r = await fetch(`${env.GENTLESUITE_URL || "https://gentlesuite.runasp.net"}/api/integrations/hub/v1/${pfad}`, { method: daten ? "POST" : "GET", redirect: "error", signal: AbortSignal.timeout(25000),
      headers: { "X-Api-Key": key, ...(daten ? { "Content-Type": "application/json" } : {}) }, body: daten && JSON.stringify(daten) });
    d = await r.json().catch(() => null);
  } catch (e) { console.error("GentleSuite:", e.name, e.cause?.code || ""); fehler("GentleSuite antwortet gerade nicht. Bitte versucht es gleich noch einmal.", 502); }
  if (r.status === 401) fehler("GentleSuite lehnt den Schlüssel ab. Bitte prüft GENTLESUITE_API_KEY in Vercel.", 502);
  if (!r.ok || !d) { console.error("GentleSuite: Status", r.status); fehler(`GentleSuite hat die Anfrage nicht angenommen (Status ${r.status}).`, 502); }
  return d;
};
const datum = d => d.split("-").reverse().join(".");
/* Dieselbe Anfrage darf mehrfach geschickt werden: die externalId verhindert Dubletten. */
const insCrm = async w => {
  const art = `Hochzeitseinladung${w.paket ? ` „${PAKETE[w.paket]}“` : ""}`;
  const d = await suite("customers", {
    // beide Namen als Vorname und keine Firma: sonst hielte GentleSuite zwei Paare mit gleichen Vornamen für dieselbe Firma
    firstName: `${w.vorname1} & ${w.vorname2}`.slice(0, 100).toWellFormed(), email: w.email, phone: w.telefon || null,
    inquirySubject: `${art}${w.feier ? `, Feier am ${datum(w.feier)}` : ""} · über ${w.quelle || "Website"}`,
    sourceNote: [`${ANGABEN.marke}: ${art}`, w.feier && `Hochzeit am ${datum(w.feier)}`, w.farbe && `Farbwelt: ${FARBEN[w.farbe][0]}`, w.domain && "Wünscht eine eigene Webadresse",
      `Kam über: ${w.quelle || "Website, ohne Kampagnen-Link"}`, w.nachricht && `Nachricht: ${w.nachricht}`].filter(Boolean).join("\n").slice(0, 950).toWellFormed(),
    expectedRevenue: ANGABEN.preise[w.paket] ?? null, channel: w.quelle || "Website",
    externalId: `gentle-weddings-${w.id}-${new Date(w.angelegt).getTime()}` });
  const crm = /^https:\/\//.test(d.crmUrl) ? d.crmUrl : "ja";
  await frage("UPDATE verkauf_anfragen SET crm=$1 WHERE id=$2", [crm, w.id]); return crm;
};

const annehmen = async (ein, ip, wo) => {
  if (ein.website) return; // unsichtbares Feld, füllen nur Automaten aus
  const w = { vorname1: zeile(ein.vorname1, 60), vorname2: zeile(ein.vorname2, 60), email: zeile(ein.email, 200), telefon: zeile(ein.telefon, 40), feier: /^20\d\d-\d\d-\d\d$/.test(ein.feier) ? ein.feier : "",
    paket: Object.hasOwn(PAKETE, ein.paket) ? ein.paket : "", farbe: Object.hasOwn(FARBEN, ein.farbe) ? ein.farbe : "", domain: ein.domain === true, nachricht: text(ein.nachricht, 2000), quelle: zeile(ein.quelle, 120) };
  if (!w.vorname1 || !w.vorname2) fehler("Bitte gebt eure beiden Vornamen an.");
  if (!mailadresse(w.email)) fehler("Bitte prüft eure E-Mail-Adresse.");
  if (ein.einverstanden !== true) fehler("Bitte bestätigt, dass ihr die Hinweise zum Datenschutz gelesen habt.");
  await bremse("anfrage", 6, ip);
  const s = Object.keys(w), [neu] = await frage(`INSERT INTO verkauf_anfragen(${s.join(",")}) VALUES(${s.map((_, i) => `$${i + 1}`).join(",")}) RETURNING id,angelegt`, Object.values(w));
  // die Anfrage ist gespeichert: E-Mail und GentleSuite laufen nach der Antwort weiter und dürfen sie nicht scheitern lassen
  if (env.GENTLESUITE_API_KEY) waitUntil(insCrm({ ...w, ...neu }).catch(e => console.error("GentleSuite:", e.message)));
  if (env.SMTP_PASSWORT) waitUntil(sende(`Neue Anfrage von ${w.vorname1} & ${w.vorname2}`, [w.email, w.telefon, w.feier && `Hochzeit am ${datum(w.feier)}`, w.paket && `Paket: ${PAKETE[w.paket]}`,
    w.farbe && `Farbwelt: ${FARBEN[w.farbe][0]}`, w.domain && "Wünscht eine eigene Webadresse", w.quelle && `Kam über: ${w.quelle}`, w.nachricht && `\n${w.nachricht}`, `\nAntwortet direkt auf diese E-Mail. Alle Anfragen: ${wo}/anfragen/`].filter(Boolean).join("\n"), w.email)
    .catch(e => console.error("E-Mail:", e.message)));
};

/* ---------- Zugang für euch ---------- */
const hash = s => createHash("sha256").update(s).digest(), gleich = (a, b) => timingSafeEqual(hash(a), hash(b));
const passwort = () => [...(env.ANFRAGEN_PASSWORT || "")].length >= 12 ? env.ANFRAGEN_PASSWORT : fehler("Tragt in Vercel zuerst ANFRAGEN_PASSWORT ein (mindestens 12 Zeichen) und stoßt den Deploy neu an.", 403);
const stempel = bis => createHmac("sha256", passwort()).update(`anfragen:${bis}`).digest("hex");
const drin = anfrage => { const [, bis, s] = /(?:^|;\s*)anfragen=(\d+)\.([0-9a-f]{64})/.exec(anfrage.headers.get("cookie") || "") || []; return !!s && +bis > Date.now() && gleich(s, stempel(bis)); };
const keks = (anfrage, wert, dauer) => `anfragen=${wert}; Path=/api/anfrage; HttpOnly; SameSite=Strict; Max-Age=${dauer}${anfrage.headers.get("x-forwarded-proto")?.startsWith("https") ? "; Secure" : ""}`;

async function bearbeite(anfrage) {
  const a = new URL(anfrage.url, "http://x").searchParams.get("a") || "", post = anfrage.method === "POST";
  // Vercel setzt diesen Wert selbst, Besucher können ihn nicht fälschen
  const ip = (anfrage.headers.get("x-vercel-forwarded-for") || anfrage.headers.get("x-forwarded-for") || "").split(",")[0].trim();
  let ein = {};
  if (post) {
    if (!(anfrage.headers.get("content-type") || "").startsWith("application/json")) fehler("JSON erwartet", 415); // fremde Formulare können das nicht senden (CSRF)
    const roh = await anfrage.text(); if (roh.length > 20000) fehler("Zu viele Daten", 413);
    try { ein = JSON.parse(roh); } catch { ein = null; } if (!ein || typeof ein !== "object") fehler("Ungültige Daten");
    if (!a) { await annehmen(ein, ip, new URL(anfrage.url, "http://x").origin); return json({ ok: true }); }
    if (a === "login") {
      const p = passwort(); await bremse("login", 8, ip); if (!gleich(p, String(ein.passwort ?? ""))) fehler("Das Passwort stimmt nicht.", 401);
      const bis = Date.now() + 7 * TAG; return json({ ok: true }, 200, keks(anfrage, `${bis}.${stempel(bis)}`, 7 * TAG / 1000));
    }
    if (a === "logout") return json({ ok: true }, 200, keks(anfrage, "", 0));
  }
  if (!drin(anfrage)) fehler("Bitte anmelden.", 401);
  if (a === "liste" && !post) return json({ anfragen: await frage("SELECT * FROM verkauf_anfragen ORDER BY erledigt, id DESC LIMIT 500"), suite: !!env.GENTLESUITE_API_KEY });
  if (a === "mailtest" && post) {
    await bremse("mailtest", 10, ip);
    try { return json({ an: await sende("Test: Benachrichtigung funktioniert", "Ab jetzt bekommt ihr jede neue Anfrage auch per E-Mail.") }); }
    catch (e) { if (e instanceof Fehler) throw e; console.error("E-Mail:", e.message); fehler(e.code === "EAUTH" ? "Der Mailserver lehnt das Passwort ab. Bitte prüft SMTP_PASSWORT in Vercel." : `Der Mailserver antwortet nicht wie erwartet (${e.code || "unbekannt"}).`, 502); }
  }
  const id = Number.isSafeInteger(ein.id) && ein.id < 2147483648 ? ein.id : 0;
  if (a === "crm" && post) { const [w] = await frage("SELECT * FROM verkauf_anfragen WHERE id=$1", [id]); return w ? json({ crm: await insCrm(w) }) : fehler("Diese Anfrage gibt es nicht mehr.", 404); }
  if (a === "crmtest" && post) { await suite("ping"); return json({ ok: true }); }
  if (a === "erledigt" && post) { await frage("UPDATE verkauf_anfragen SET erledigt=$1 WHERE id=$2", [ein.an === true, id]); return json({ ok: true }); }
  if (a === "loeschen" && post) { await frage("DELETE FROM verkauf_anfragen WHERE id=$1", [id]); return json({ ok: true }); }
  fehler("Unbekannte Aktion", 404);
}
const weiter = async anfrage => {
  try { return await bearbeite(anfrage); }
  catch (e) { if (e instanceof Fehler) return json({ fehler: e.message }, e.code); console.error(e); return json({ fehler: "Der Server ist gerade nicht erreichbar. Bitte versucht es gleich noch einmal." }, 500); }
};
export const GET = weiter, POST = weiter;
