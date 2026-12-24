/* Muster-Einladung mit erfundenem Paar. Vornamen und Datum können in der Adresse stehen: ?v1=Lena&v2=Tom&am=2027-07-10 */
{
  const q = new URLSearchParams(location.search), name = (k, sonst) => (q.get(k) || "").trim().slice(0, 30) || sonst;
  const heute = new Date(), am = q.get("am"), tag = d => d.toISOString().slice(0, 10), plus = (d, n) => tag(new Date(+new Date(d + "T12:00:00Z") + n * 864e5));
  // Ohne Datum: der letzte Samstag im August, frühestens in vier Monaten
  let std = new Date(Date.UTC(heute.getFullYear(), 7, 31)); if (std - heute < 120 * 864e5) std = new Date(Date.UTC(heute.getFullYear() + 1, 7, 31)); std.setUTCDate(31 - (std.getUTCDay() + 1) % 7);
  const datum = /^20\d\d-\d\d-\d\d$/.test(am) && !isNaN(new Date(am)) ? am : tag(std), jahr = +datum.slice(0, 4);
  // Uhrzeit in Berlin, Sommer- oder Winterzeit
  const zone = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Berlin", hour: "2-digit", hourCycle: "h23" }).format(new Date(datum + "T12:00:00Z")) === "14" ? "+02:00" : "+01:00";
  // Ohne Nachnamen stünden die Vornamen zweimal untereinander
  document.head.insertAdjacentHTML("beforeend", "<style>.top .full{display:none}</style>");
  window.EINLADUNG = {
    beispiel: true, adresse: "",
    person1: { vorname: name("v1", "Mia"), nachname: "", figur: { kleidung: "kleid", frisur: "lang", haar: "#a8692f" } },
    person2: { vorname: name("v2", "Jonas"), nachname: "", figur: { kleidung: "anzug", frisur: "kurz", bart: true, haar: "#6b4226" } },
    beginn: `${datum}T14:00:00${zone}`, ende: `${plus(datum, 1)}T02:00:00${zone}`,
    ort: { name: "Gut Rosenhain", adresse: "Lindenallee 12, 12345 Musterstadt", hinweis: "Parkplätze findet ihr direkt am Gutshof. Für die Rückfahrt stehen ab 23 Uhr Taxis bereit." },
    text: "Wir haben uns gefunden, und jetzt sagen wir Ja. Diesen Tag möchten wir mit den Menschen verbringen, die uns am Herzen liegen. Feiert mit uns, lacht mit uns und tanzt mit uns bis in die Nacht.",
    ablauf: [["14:00", "Empfang", "Ankommen, anstoßen, umarmen", "glaeser"], ["15:00", "Trauung", "Im Garten unter den Linden", "ringe"], ["16:30", "Kaffee und Torte", "Dazu Fotos mit euch allen", "torte"], ["18:30", "Abendessen", "Lange Tafeln, gutes Essen", "teller"], ["21:00", "Party", "Erster Tanz, dann gehört die Fläche euch", "tanz"]],
    geschichte: [
      [`${jahr - 6}`, "Der erste Kaffee", "Eigentlich nur eine halbe Stunde. Am Ende hat uns das Café hinausgekehrt.", "cafe"],
      [`${jahr - 5}`, "Der erste Urlaub", "Eine Woche am Meer, zwei Sonnenbrände und die Erkenntnis: Zu zweit ist es überall schön.", "meer"],
      [`${jahr - 3}`, "Die erste Wohnung", "Vierter Stock ohne Aufzug. Wer beim Umzug geholfen hat, weiß Bescheid.", "umzug"],
      [`${jahr - 1}`, "Die Frage", "Ein Berg, ein Ring, zitternde Hände und ein sehr schnelles Ja.", "berg"],
      [`${jahr}`, "Und jetzt fehlt nur ihr", "Das schönste Kapitel möchten wir mit euch zusammen schreiben.", "fest"]],
    fotos: [["/fotos/kaffee.svg", "Zwei Kaffeetassen, aus denen ein Herz aufsteigt"], ["/fotos/meer.svg", "Sonnenuntergang am Meer mit zwei Liegestühlen"], ["/fotos/berge.svg", "Heißluftballon über den Bergen"], ["/fotos/ring.svg", "Ringschatulle unter einer Lichterkette"]],
    infos: [
      ["Dresscode", "Festlich und sommerlich. Weiß überlassen wir der Braut.", "kleidung"],
      ["Anreise", "Mit dem Auto über die B1 bis zur Lindenallee. Vom Bahnhof Musterstadt fährt um 13:15 Uhr ein Shuttle.", "anreise"],
      ["Übernachten", "Im Hotel am Markt ist ein Kontingent reserviert. Nennt bei der Buchung einfach unsere Namen.", "bett"],
      ["Geschenke", "Euer Kommen ist das schönste Geschenk. Wer uns trotzdem etwas schenken möchte: Wir sparen auf unsere Hochzeitsreise.", "geschenk"],
      ["Kinder", "Eure Kinder sind herzlich willkommen. Gebt sie bitte bei der Anmeldung mit an.", "kinder"],
      ["Fotos", "Während der Trauung bleiben die Handys in der Tasche. Danach freuen wir uns über jedes Bild.", "kamera"]],
    rsvp: { bis: plus(datum, -42), maxPersonen: 6, endpoint: "", menue: ["Fleisch", "Fisch", "Vegetarisch", "Vegan", "Kindermenü"], whatsapp: "", email: "" },
    danke: "", kontakt: {}, musik: "/musik/kanon-in-d.mp3",
  };
}
