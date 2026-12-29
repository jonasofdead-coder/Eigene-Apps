// Die Ordner und wie sie erkannt werden. "start" = von Anfang an sichtbar, die anderen erscheinen, sobald ein Brief hineinpasst.
export const ORDNER = [
  { id: 'arbeit', name: 'Arbeit & Lohn', icon: 'briefcase', farbe: '#2f6fed', start: true },
  { id: 'energie', name: 'Strom & Gas', icon: 'zap', farbe: '#d98a00', start: true },
  { id: 'versicherung', name: 'Versicherung', icon: 'shield', farbe: '#0d8f6f', start: true },
  { id: 'nebenkosten', name: 'Nebenkosten & Wohnung', icon: 'house', farbe: '#8a5cf0', start: true },
  { id: 'auto', name: 'Auto', icon: 'car', farbe: '#d5463d', start: true },
  { id: 'rechnungen', name: 'Rechnungen', icon: 'receipt', farbe: '#0b8fb3', start: true },
  { id: 'steuer', name: 'Steuer', icon: 'landmark', farbe: '#5b6472' },
  { id: 'gesundheit', name: 'Gesundheit', icon: 'heart-pulse', farbe: '#d6407f' },
  { id: 'telefon', name: 'Internet & Handy', icon: 'wifi', farbe: '#3f51b5' },
  { id: 'bank', name: 'Bank', icon: 'credit-card', farbe: '#2e7d5b' },
  { id: 'bildung', name: 'Schule & Uni', icon: 'graduation-cap', farbe: '#a0522d', start: true },
  { id: 'behoerde', name: 'Behörden', icon: 'building-2', farbe: '#6d5a4b' },
  { id: 'sonstiges', name: 'Sonstiges', icon: 'folder', farbe: '#7b8794', start: true },
];

// [Ordner, Gewicht, Muster]. Im Betreff zählt ein Treffer dreifach, in den Kopfzeilen doppelt.
export const MERKMALE = [
  ['arbeit', 5, /brutto.{0,4}netto|lohnabrechnung|gehaltsabrechnung|entgeltabrechnung|verdienstabrechnung|lohnsteuerbescheinigung|bez[üu]geabrechnung|gehaltszettel|personal(frage)?bogen|(stunden|monats|brutto)lohns?\b|gehaltsanpassung/i],
  ['arbeit', 4, /arbeitsvertrag|(arbeits|zwischen|praktikums)zeugnis|zeugnis [üu]ber (ihre|deine|die) t[äa]tigkeit|t[äa]tigkeit in unserem (unternehmen|haus)|meldebescheinigung|sozialversicherung nach|gehaltserh[öo]hung|tariferh[öo]hung|urlaubsanspruch|k[üu]ndigung (ihres|des) arbeitsverh/i],
  ['arbeit', 2, /arbeitgeber|personal-?(nr|nummer)|lohnart|steuerklasse|netto-?verdienst|auszahlungsbetrag|lohnsteuer|besch[äa]ftigung|betriebsrat|personalabteilung|werkstudent|\bhr services\b/i],
  ['energie', 5, /stromrechnung|gasrechnung|erdgas|stromverbrauch|gasverbrauch|stromz[äa]hler|gasz[äa]hler|z[äa]hlerstand|(ihren|den) z[äa]hler|stromtarif|gastarif|energieabrechnung|(fern|nah)w[äa]rme|w[äa]rmeabrechnung|stromlieferung|energieversorgung|strompreis|gaspreis|arbeitspreis|netzbetreiber/i],
  ['energie', 3, /\bstrom\b|\bgas\b|\bkwh\b|z[äa]hlernummer|abschlag|stadtwerke|energie\b|marktlokation/i],
  ['versicherung', 5, /versicherungsschein|haftpflichtversicherung|hausratversicherung|rechtsschutz|berufsunf[äa]higkeit|unfallversicherung|lebensversicherung|kfz-versicherung|kaskoversicherung|versicherungspolice|gesamtpolice|beitragsrechnung|versicherungsbeitrag|versicherungsvertrag/i],
  ['versicherung', 3, /versicherungsschutz|versicherungsnummer|versicherungsjahr|versicherungsnehmer|versicherung ag|versicherungs-?ag|\bpolice\b|deckungssumme|selbstbeteiligung|schadenfreiheit|schadennummer|versicherungsschein/i],
  ['nebenkosten', 6, /nebenkostenabrechnung|betriebskostenabrechnung|heizkostenabrechnung|betriebs- und nebenkosten|heizkosten- und betriebskosten|hausgeldabrechnung|betriebskosten/i],
  ['nebenkosten', 4, /mieterh[öo]hung|mietvertrag|mietanpassung|kaltmiete|warmmiete|hausverwaltung|eigent[üu]merversammlung|kaution|wohnungs(bau)?genossenschaft|vermieter|rauch(warn)?melder|heizk[öo]rper|heizkostenverteiler/i],
  ['nebenkosten', 2, /\bmiete\b|mieter|wohnung|hausordnung|treppenhaus|m[üu]llabfuhr|nebenkosten|grundsteuer/i],
  ['auto', 6, /kraftfahrzeugsteuer|kfz-?steuer|hauptuntersuchung|abgasuntersuchung|verwarnungsgeld|bu[ßs]+geld|geschwindigkeits[üu]berschreitung|parkschein|parkverst|fahrzeugschein|zulassungsbescheinigung|inspektion mit|[öo]lwechsel|reifenwechsel|r[üu]ckrufaktion|punkte in flensburg/i],
  ['auto', 3, /autohaus|werkstatt|kfz|fahrzeug|kennzeichen|\bt[üu]v\b|km-?stand|kilometerstand|adac|(winter|sommer|alt|ganzjahres)?reifen\b|fahrerlaubnis|f[üu]hrerschein/i],
  ['rechnungen', 3, /(\b|schluss|teil|abschlags|sammel|monats)rechnung\b|mahnung|zahlungserinnerung|rechnungsbetrag|inkasso|offener? (gesamt)?betrag|lieferschein|auftragsbest[äa]tigung/i],
  ['rechnungen', 8, /inkasso|forderungsmanagement|hauptforderung|gl[äa]ubiger/i],
  ['rechnungen', 1, /rechnungsnummer|mwst|zahlbar|bestellung|artikel/i],
  ['steuer', 7, /einkommensteuer|steuerbescheid|solidarit[äa]tszuschlag|umsatzsteuer-?voranmeldung|steuererkl[äa]rung|kirchensteuer\b.*bescheid|(?<!lohn)steuerbescheinigung/i],
  ['steuer', 5, /(?<!(das|dem|ans|vom|beim|zum) )finanzamt|steuernummer:|identifikationsnummer|steuerliche|\belster\b/i],
  ['gesundheit', 7, /arbeitsunf[äa]higkeitsbescheinigung|arbeitsunf[äa]higkeits-/i],
  ['gesundheit', 6, /krankenkasse|krankenversicherung|zahn[äa]rztlich|zahnarzt|arztpraxis|patient|behandlung|zusatzbeitrag|heil- und kostenplan|gesundheitskarte|vorsorgeuntersuchung|labor(befund|werte)|rezept\b|apotheke|fach[äa]rzt|gemeinschaftspraxis|versichertenkarte|klinik|krankenhaus|physiotherapie/i],
  ['gesundheit', 3, /\bpraxis\b|dr\. med|diagnose|impfung|\baok\b|barmer|techniker krankenkasse|\bdak\b|\bikk\b|versichertennummer/i],
  ['telefon', 6, /telekommunikation|mobilfunk|festnetz|internetanschluss|glasfaser|\bdsl\b|rufnummer|datenvolumen|handyvertrag|sim-?karte|rundfunkbeitr[aä]g|\bgez\b|router/i],
  ['telefon', 3, /telekom|vodafone|\bo2\b|1&1|congstar|breitband|internet und/i],
  ['bank', 5, /kontoauszug|kreditkarte|girokonto|kontof[üu]hrung|depot|sparkonto|darlehen|kreditvertrag|ratenkredit|kreditkonto|freistellungsauftrag|bauspar(vertrag|kasse|konto)|verm[öo]genswirksame|zinssatz|wertpapier/i],
  ['bank', 4, /(sparkassen|giro|debit|kredit|master|bank)-?card|(neue|alte) karte\b.*\bpin\b/is],
  ['bank', 3, /bankkarte|girocard|online-?banking|schufa/i],
  ['bildung', 6, /semesterbeitrag|r[üu]ckmeldung|sommersemester|wintersemester|immatrikulation|exmatrikulation|matrikelnummer|studierendenwerk|baf[öo]g|pr[üu]fungsamt|studienbescheinigung|studiengeb|certificate of|certify that/i],
  ['bildung', 8, /(jahres|halbjahres|schul|abschluss|abitur|abgangs|semester|pr[üu]fungs|bachelor|master|diplom|ausbildungs|hochschul)-?zeugnis|hochschulreife|mittlere[nr]? (reife|schulabschluss)|abiturpr[üu]fung|notenspiegel|noten[üu]bersicht|leistungs[üu]bersicht|transcript of records|akademischen grad|volkshochschule/i],
  ['bildung', 5, /schuljahr|jahrgangsstufe|klassenleit|\bects\b/i],
  ['bildung', 2, /(gymnasium|realschule|mittelschule|grundschule|berufsschule)(?![\p{L}-]*(str|platz|weg))/iu],
  ['behoerde', 3, /wahlbenachrichtigung|wahlamt|wahlraum|wahllokal|wahlbezirk/i],
  ['behoerde', 6, /f[üu]hrungszeugnis|bundesamt f[üu]r justiz/i],
  ['behoerde', 7, /mikrozensus|landesamt|bundesamt|\bzensus\b/i],
  ['bildung', 3, /hochschule|universit[äa]t|\bschule\b|ausbildung|\bihk\b|(schul|abschluss|abitur|semester)-?zeugnis|studium|seminar|kursgeb/i],
  ['behoerde', 5, /b[üu]rgerb[üu]ro|einwohnermeldeamt|personalausweis|reisepass|landratsamt|agentur f[üu]r arbeit|jobcenter|familienkasse|kindergeld|wahlbenachrichtigung|standesamt|(?<!(beim|registergericht|am|sitz)[ :]*)amtsgericht (?!.{0,30}(hrb|rdg|hra))|deutsche rentenversicherung|renteninformation|elterngeld|wohngeld|stadtkasse|gemeindekasse|(abfall|m[üu]ll|kindergarten|hunde)(geb[üu]hr|steuer)|kindertagesst[äa]tte/i],
  ['behoerde', 2, /aktenzeichen|(?<!\b(uns|mir|bitte)\b.{0,40})bescheid\b(?! (geben|sagen|wissen))|beh[öo]rde|rathaus|gemeinde|ordnungsamt/i],
];

// Art des Schreibens je Ordner, das erste passende Muster gewinnt.
export const ARTEN = {
  arbeit: [['Sozialversicherung', /meldebescheinigung/i], ['Personalunterlagen', /personal(frage)?bogen|stammdatenblatt|personalakte/i], ['Lohnabrechnung', /brutto.{0,4}netto|lohnabrechnung|gehaltsabrechnung|entgeltabrechnung|verdienstabrechnung|bez[üu]geabrechnung|gehaltszettel/i], ['Lohnsteuerbescheinigung', /lohnsteuerbescheinigung/i], ['Sozialversicherung', /meldebescheinigung|sozialversicherung/i], ['Zeugnis', /zeugnis/i], ['Gehaltsanpassung', /gehaltserh|tariferh|(entgelt|gehalts|lohn)anpassung|(anpassung|erh[öo]hung) (ihres|deines|des) \p{L}*(lohns?|gehalts|entgelts)/iu], ['Vertrag', /arbeitsvertrag|vertrags[äa]nderung|befristung/i], ['Kündigung', /k[üu]ndigung/i]],
  energie: [['Zählerablesung', /z[äa]hler(stand)? (ab|mit|melden)|lesen sie .{0,30}z[äa]hler|ablesung ihres|z[äa]hlerstand.{0,40}(mitteilen|melden|ablesen)|ablesekarte|(z[äa]hler|verbrauchs)ablesung|mitteilung (ihres|des) z[äa]hler/i], ['Jahresabrechnung', /jahresabrechnung|jahresrechnung|verbrauchsabrechnung|schlussrechnung|stromrechnung|gasrechnung|(energie|w[äa]rme)abrechnung/i], ['Preisänderung', /([äa]ndern|erh[öo]hen|senken|passen).{0,50}preis|preis(anpassung|[äa]nderung|erh[öo]hung)|(anpassung|[äa]nderung|erh[öo]hung) .{0,30}preis|neuer? (strom|gas|arbeits)preis|neue(n)? preise|preis .{0,24}[äa]ndert sich/i], ['Abschlag', /abschlag/i], ['Vertrag', /vertragsbest[äa]tigung|willkommen|liefervertrag|vertragsverl/i]],
  versicherung: [['Kündigung', /k[üu]ndigungsschreiben|vertrag endet|k[üu]ndigung .{0,40}(best[äa]tig|erhalten|eingegangen|liegt)/i], ['Schaden', /unfallmeldung|leistungsnummer|\bunfall vom\b/i], ['Versicherungsschein', /versicherungsschein(?!-?n(r|u))|police|nachtrag/i], ['Beitragsrechnung', /beitragsrechnung|beitrags(anpassung|[äa]nderung)|jahresbeitrag|versicherungsbeitrag|beitrag/i], ['Schaden', /schaden(s)?(meldung|nummer|fall|regulierung)/i], ['Kündigung', /k[üu]ndigung/i]],
  nebenkosten: [['Nebenkostenabrechnung', /nebenkostenabrechnung|betriebskostenabrechnung|heizkostenabrechnung|nebenkosten|betriebskosten|hausgeld/i], ['Mieterhöhung', /mieterh[öo]hung|mietanpassung|(erh[öo]hung|anpassung) (der|ihrer|deiner) (kalt)?miete/i], ['Eigentümerversammlung', /eigent[üu]merversammlung/i], ['Mietvertrag', /mietvertrag|kaution/i], ['Termin', /ablesetermin|ablesung|termin|rauch(warn)?melder|handwerker/i]],
  auto: [['Kfz-Steuer', /kraftfahrzeugsteuer|kfz-?steuer/i], ['Bußgeld', /verwarnung|bu[ßs]+geld|anh[öo]rung|parkverst|geschwindigkeits/i], ['Versicherung', /kfz-versicherung|kasko|haftpflicht/i], ['HU / TÜV', /^(?!.*(rechnung|betrag)).*(hauptuntersuchung|\bt[üu]v\b)/is], ['Werkstattrechnung', /inspektion|[öo]lwechsel|reparatur|werkstatt|autohaus|reifen|hauptuntersuchung/i], ['Rückruf', /r[üu]ckruf/i]],
  rechnungen: [['Mahnung', /mahnung|zahlungserinnerung|inkasso|letzte zahlungsaufforderung/i], ['Gutschrift', /gutschrift/i], ['Angebot', /\bangebot\b|kostenvoranschlag/i], ['Rechnung', /./]],
  steuer: [['Steuerbescheinigung', /(?<!lohn)steuerbescheinigung/i], ['Nachforderung', /nachforderung|nachreichung|(belege|unterlagen|nachweise) (ben[öo]tigt|nach|ein)|reichen sie/i], ['Steuerbescheid', /bescheid|festsetzung|festgesetzt werden|verbleibende steuer/i], ['Erinnerung', /erinnerung|steuererkl[äa]rung/i]],
  gesundheit: [['Krankmeldung', /arbeitsunf[äa]hig(keits)?(-|bescheinigung| seit| geschrieben)|krankschreibung/i], ['Arztrechnung', /rechnung|liquidation|erlauben wir uns zu berechnen/i], ['Krankenkasse', /krankenkasse|zusatzbeitrag|gesundheitskarte|versichertennummer/i], ['Befund', /befund|diagnose|arztbrief/i], ['Termin', /termin|vorsorge/i]],
  telefon: [['Rundfunkbeitrag', /rundfunkbeitr[aä]g/i], ['Rechnung', /rechnung/i], ['Termin', /(?<!kein(en)? )techniker|\btermin/i], ['Vertrag', /vertrag|tarif|willkommen/i], ['Kündigung', /k[üu]ndigung/i]],
  bank: [['Kontoauszug', /kontoauszug/i], ['Kreditkarte', /kreditkarte/i], ['Karte & PIN', /\bpin\b|girocard|bankkarte|sparkassen-?card/i], ['Bausparen', /bauspar/i], ['Kredit', /darlehen|kredit/i], ['Geänderte Bedingungen', /bedingungen|entgelt|preis- und leistungsverzeichnis/i]],
  bildung: [['Rückmeldung', /r[üu]ckmeldung|semesterbeitrag/i], ['BAföG', /baf[öo]g/i], ['Zeugnis', /(?<!f[üu]hrungs)zeugnis/i], ['Notenübersicht', /notenspiegel|noten[üu]bersicht|leistungs[üu]bersicht|transcript of records/i], ['Urkunde', /urkunde|zertifikat|akademischen grad|certificate|diploma/i], ['Bescheinigung', /bescheinigung/i], ['Einladung', /einladung|elternabend/i], ['Prüfung', /pr[üu]fung|noten/i], ['Zulassung', /zulassung|immatrikulation/i]],
  behoerde: [['Führungszeugnis', /f[üu]hrungszeugnis/i], ['Rente', /rente/i], ['Bescheid', /(?<!\b(uns|mir|bitte)\b.{0,40})bescheid(?! (geben|sagen|wissen))/i], ['Wahl', /wahlbenachrichtigung/i], ['Ausweis', /ausweis|reisepass/i], ['Anhörung', /anh[öo]rung/i]],
  sonstiges: [['Angebot', /\bangebot\b/i], ['Gutschrift', /gutschrift/i], ['Einladung', /einladung|laden (wir )?sie/i], ['Kündigung', /k[üu]ndigung/i], ['Vertrag', /vertrag/i], ['Information', /information|[äa]nderung/i]],
};

// Bekannte Absender: [Muster, Name, üblicher Ordner]. Hilft, wenn der Name nur im Logo oder mitten in einem langen Satz steht.
export const BEKANNT = [
  [/\bdekra\b/i, 'DEKRA', 'auto'], [/\bt[üu]v (s[üu]d|nord|rheinland|hessen)\b/i, null, 'auto'], [/\bg[tT][üÜ]\b/, 'GTÜ', 'auto'], [/\badac\b/i, 'ADAC', 'auto'], [/kraftfahrt-?bundesamt/i, 'Kraftfahrt-Bundesamt', 'auto'],
  [/\bfinanzamt\b/i, null, 'steuer'], [/\bw[üu]stenrot\b/i, 'Wüstenrot', 'bank'], [/\bschw[äa]bisch hall\b/i, 'Schwäbisch Hall', 'bank'], [/\bsparkasse\b/i, null, 'bank'], [/\bvolksbank\b/i, null, 'bank'], [/\bcommerzbank\b/i, 'Commerzbank', 'bank'], [/\bdeutsche bank\b/i, 'Deutsche Bank', 'bank'], [/\bpostbank\b/i, 'Postbank', 'bank'], [/\bing-?diba\b/i, 'ING', 'bank'], [/\bdkb\b/i, 'DKB', 'bank'], [/\btrade republic\b/i, 'Trade Republic', 'bank'], [/\bschufa\b/i, 'SCHUFA', 'bank'],
  [/\baxa\b/i, null, 'versicherung'], [/\ballianz\b/i, 'Allianz', 'versicherung'], [/\bhuk-?(coburg|24)\b/i, 'HUK-COBURG', 'versicherung'], [/\bergo\b/i, 'ERGO', 'versicherung'], [/\bdevk\b/i, 'DEVK', 'versicherung'], [/\blvm\b/i, 'LVM', 'versicherung'], [/\bdebeka\b/i, 'Debeka', 'versicherung'], [/\bcosmos-?direkt\b/i, 'CosmosDirekt', 'versicherung'], [/\bgothaer\b/i, 'Gothaer', 'versicherung'], [/\bversicherungskammer\b/i, 'Versicherungskammer', 'versicherung'], [/\bw[üu]rttembergische\b/i, 'Württembergische', 'versicherung'], [/\br\+v\b/i, 'R+V', 'versicherung'],
  [/\bstadtwerke\b/i, null, 'energie'], [/\be\.?on\b(?! energie)/i, 'E.ON', 'energie'], [/\bvattenfall\b/i, 'Vattenfall', 'energie'], [/\benbw\b/i, 'EnBW', 'energie'], [/\bn-?ergie\b/, 'N-ERGIE', 'energie'], [/\bbayernwerk\b/i, 'Bayernwerk', 'energie'], [/\btechem\b/i, 'Techem', 'nebenkosten'], [/\bista\b/, 'ista', 'nebenkosten'], [/\bbrunata\b/i, 'BRUNATA', 'nebenkosten'],
  [/\baok\b/i, 'AOK', 'gesundheit'], [/\bbarmer\b/i, 'BARMER', 'gesundheit'], [/\btechniker krankenkasse\b/i, 'Techniker Krankenkasse', 'gesundheit'], [/\bdak-?gesundheit\b/i, 'DAK-Gesundheit', 'gesundheit'], [/\bikk\b/i, 'IKK', 'gesundheit'], [/\bkaufm[äa]nnische krankenkasse\b|\bkkh\b/i, 'KKH', 'gesundheit'],
  [/\btelekom\b/i, 'Telekom', 'telefon'], [/\bvodafone\b/i, 'Vodafone', 'telefon'], [/\btelef[óo]nica\b|\bo2\b/i, 'O2', 'telefon'], [/\b1&1\b|\b1und1\b/i, '1&1', 'telefon'], [/\bcongstar\b/i, 'congstar', 'telefon'], [/\bbeitragsservice\b/i, 'Beitragsservice', 'telefon'],
  [/\bdeutsche rentenversicherung\b/i, 'Deutsche Rentenversicherung', 'behoerde'], [/\bbundesagentur f[üu]r arbeit\b|\bagentur f[üu]r arbeit\b/i, 'Agentur für Arbeit', 'behoerde'], [/\bfamilienkasse\b/i, 'Familienkasse', 'behoerde'], [/\blandratsamt\b/i, null, 'behoerde'],
];
// Woran man Werbung erkennt. Zählt nur, wenn nichts zu zahlen ist.
export const WERBUNG = /ihre vorteile|jetzt (termin|bestellen|abschlie|sichern|wechseln|informieren|beraten)|sichern sie sich|lohnt sich|gutschein|gratis|geschenkt?\b|nur f[üu]r kurze zeit|profitieren sie|unser angebot f[üu]r sie|\brabatt\b|barem? geld|bares geld/gi;
