/**
 * Mám se. – backend e-shopu (Google Apps Script, Web App)
 *
 * Skript musí být vytvořen z Google Tabulky Objednavky_MamSe
 * (Rozšíření → Apps Script), aby fungoval getActiveSpreadsheet().
 *
 * Nasazení: Nasadit → Nová nasazení → Webová aplikace
 *   Spustit jako: já (mam.se.tecka@gmail.com)
 *   Přístup: kdokoli
 * Po každé změně kódu nutno udělat „Spravovat nasazení → upravit → nová verze".
 */

const CONFIG = {
  // Číslo účtu vždy v IBAN formátu bez mezer, např. 'CZ6508000000192000145399'
  IBAN: 'DOPLNIT_IBAN',
  // Zobrazení čísla účtu v e-mailu (tvar předčíslí-číslo/kód banky)
  ACCOUNT_DISPLAY: 'DOPLNIT_CISLO_UCTU',
  SENDER_NAME: 'Mám se.',
  OWNER_EMAIL: 'mam.se.tecka@gmail.com',
  SITE: 'https://mam-se.cz',
  TZ: 'Europe/Prague',
  // Ceny dopravy jsou autoritativně tady (frontend jim nevěříme)
  SHIPPING: {
    zasilkovna: { name: 'Zásilkovna – výdejní místo', price: 89 },
    osobne: { name: 'Osobní odběr – Brno / Troubsko', price: 0 },
  },
  SHEET_ORDERS: 'Objednavky',
  SHEET_PRODUCTS: 'Produkty',
  SHEET_CONTACT: 'Kontakt',
  STATUSES: ['Čeká na platbu', 'Zaplaceno', 'Odesláno', 'Zrušeno'],
  MAX_QTY: 20,
};

/* ------------------------------------------------------------------ */
/*  Web App endpointy                                                  */
/* ------------------------------------------------------------------ */

function doGet(e) {
  const action = e && e.parameter && e.parameter.action;
  if (action === 'products') return json_({ ok: true, products: activeProducts_() });
  return json_({ ok: true, status: 'Mám se. API běží' });
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  let locked = false;
  try {
    lock.waitLock(30000); // dvě současné objednávky nesmí dostat stejný VS
    locked = true;
    const data = JSON.parse(e.postData.contents);
    if (data.website) return json_({ ok: true }); // honeypot – bot
    if (data.type === 'kontakt') return handleContact_(data);
    return handleOrder_(data);
  } catch (err) {
    console.error(err && err.stack || err);
    const msg = err && err.userMessage ? err.userMessage : 'Objednávku se nepodařilo zpracovat. Zkuste to prosím znovu nebo napište na ' + CONFIG.OWNER_EMAIL + '.';
    return json_({ ok: false, error: msg });
  } finally {
    if (locked) lock.releaseLock();
  }
}

/* ------------------------------------------------------------------ */
/*  Objednávka                                                         */
/* ------------------------------------------------------------------ */

function handleOrder_(d) {
  const o = validateOrder_(d);

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(CONFIG.SHEET_ORDERS);
  if (!sheet) throw userError_('Chybí list ' + CONFIG.SHEET_ORDERS + '. Spusťte funkci setupSheet().');

  const now = new Date();
  const vs = nextVs_(sheet, now);
  const datum = Utilities.formatDate(now, CONFIG.TZ, 'dd.MM.yyyy HH:mm');
  const polozky = o.items.map(i => i.qty + 'x ' + i.name + (i.variant ? ' (' + i.variant + ')' : '')).join('; ');

  sheet.appendRow([
    datum, vs, CONFIG.STATUSES[0], o.jmeno, o.email, o.telefon,
    o.doprava.name, o.adresa, polozky, o.total, o.poznamka,
  ]);
  SpreadsheetApp.flush();

  const spd = buildSpd_(o.total, vs);
  let mailSent = false;
  try {
    sendConfirmation_(o, vs, spd, polozky);
    mailSent = true;
  } catch (err) {
    console.error('E-mail se nepodařilo odeslat: ' + (err && err.stack || err));
  }

  return json_({ ok: true, vs: vs, total: o.total, spd: spd, mailSent: mailSent });
}

function validateOrder_(d) {
  const str = (v, max) => String(v == null ? '' : v).trim().slice(0, max);
  const jmeno = str(d.jmeno, 100);
  const email = str(d.email, 120);
  const telefon = str(d.telefon, 30);
  const poznamka = str(d.poznamka, 500);
  const adresa = str(d.adresa, 200);

  if (jmeno.length < 3) throw userError_('Vyplňte prosím jméno a příjmení.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw userError_('Zadejte prosím platný e-mail.');
  if (telefon.replace(/\D/g, '').length < 9) throw userError_('Zadejte prosím platný telefon.');
  if (d.souhlas !== true) throw userError_('Je nutný souhlas s obchodními podmínkami.');

  const doprava = CONFIG.SHIPPING[d.doprava];
  if (!doprava) throw userError_('Neplatný způsob dopravy.');
  if (d.doprava === 'zasilkovna' && adresa.length < 3) throw userError_('Vyplňte prosím výdejní místo Zásilkovny.');

  if (!Array.isArray(d.items) || !d.items.length || d.items.length > 30) throw userError_('Košík je prázdný.');

  const catalog = {};
  activeProducts_().forEach(p => { catalog[p.id] = p; });

  let subtotal = 0;
  const items = d.items.map(it => {
    const p = catalog[String(it.id)];
    if (!p) throw userError_('Produkt už není v nabídce: ' + str(it.id, 40));
    const qty = Number(it.qty);
    if (!Number.isInteger(qty) || qty < 1 || qty > CONFIG.MAX_QTY) throw userError_('Neplatný počet kusů.');
    const variant = str(it.variant, 40);
    if (p.varianty.length && p.varianty.indexOf(variant) === -1) throw userError_('Zvolte prosím variantu u produktu ' + p.nazev + '.');
    subtotal += p.cena * qty;
    return { name: p.nazev, variant: p.varianty.length ? variant : '', qty: qty, price: p.cena };
  });

  return {
    jmeno: jmeno, email: email, telefon: telefon, poznamka: poznamka,
    adresa: d.doprava === 'osobne' ? (adresa || 'Osobní odběr') : adresa,
    doprava: doprava, items: items, subtotal: subtotal,
    total: subtotal + doprava.price,
  };
}

/** Další sekvenční VS ve tvaru RRRRNNN (2026001, 2026002 …). Volat jen pod zámkem. */
function nextVs_(sheet, now) {
  const year = Utilities.formatDate(now, CONFIG.TZ, 'yyyy');
  const last = sheet.getLastRow();
  let max = 0;
  if (last >= 2) {
    sheet.getRange(2, 2, last - 1, 1).getValues().forEach(r => {
      const v = String(r[0]);
      if (v.indexOf(year) === 0 && v.length >= 7) {
        const n = parseInt(v.slice(4), 10);
        if (n > max) max = n;
      }
    });
  }
  return year + ('00' + (max + 1)).slice(-3);
}

/** Platební řetězec dle Short Payment Descriptor 1.0 (QR Platba). */
function buildSpd_(total, vs) {
  return 'SPD*1.0*ACC:' + CONFIG.IBAN + '*AM:' + Math.round(total) + '.00*CC:CZK*X-VS:' + vs +
    '*MSG:Mam se objednavka ' + vs;
}

/* ------------------------------------------------------------------ */
/*  E-mail s inline QR kódem                                           */
/* ------------------------------------------------------------------ */

function sendConfirmation_(o, vs, spd, polozky) {
  let qrBlob = null;
  try {
    const url = 'https://api.qrserver.com/v1/create-qr-code/?size=320x320&margin=8&format=png&data=' + encodeURIComponent(spd);
    const res = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
    if (res.getResponseCode() === 200) qrBlob = res.getBlob().setName('qr-platba.png');
  } catch (err) {
    console.error('QR API selhalo: ' + err);
  }

  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const kc = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0') + '\u00a0Kč';
  const rows = o.items.map(i =>
    '<tr><td style="padding:4px 12px 4px 0">' + i.qty + '× ' + esc(i.name) + (i.variant ? ' (' + esc(i.variant) + ')' : '') +
    '</td><td style="text-align:right">' + kc(i.price * i.qty) + '</td></tr>').join('');

  const html =
    '<div style="font-family:Arial,sans-serif;color:#2b2a28;max-width:560px;line-height:1.5">' +
    '<h2 style="color:#2f5d50">Děkujeme za objednávku č. ' + vs + '</h2>' +
    '<p>Ahoj ' + esc(o.jmeno.split(' ')[0]) + ', objednávku jsme přijali. Jakmile dorazí platba, ozveme se s odesláním.</p>' +
    '<table style="border-collapse:collapse;width:100%">' + rows +
    '<tr><td style="padding:4px 12px 4px 0">' + esc(o.doprava.name) + '</td><td style="text-align:right">' + kc(o.doprava.price) + '</td></tr>' +
    '<tr><td style="padding-top:8px;border-top:1px solid #ccc"><b>Celkem k úhradě</b></td><td style="text-align:right;padding-top:8px;border-top:1px solid #ccc"><b>' + kc(o.total) + '</b></td></tr></table>' +
    '<h3>Platba</h3>' +
    (qrBlob ? '<p><img src="cid:qrCode" alt="QR Platba" width="220" height="220"></p><p>Naskenujte QR kód v bankovní aplikaci, nebo zaplaťte ručně:</p>' : '<p>Zaplaťte prosím ručně:</p>') +
    '<ul><li>Číslo účtu: <b>' + esc(CONFIG.ACCOUNT_DISPLAY) + '</b></li>' +
    '<li>Částka: <b>' + kc(o.total) + '</b></li>' +
    '<li>Variabilní symbol: <b>' + vs + '</b></li></ul>' +
    '<p style="font-size:13px;color:#555">Doručení: ' + esc(o.doprava.name) + (o.adresa ? ' – ' + esc(o.adresa) : '') + '</p>' +
    '<p style="font-size:13px;color:#555">Podrobnosti najdete v <a href="' + CONFIG.SITE + '/obchodni-podminky/">obchodních podmínkách</a>. ' +
    'Zboží můžete do 14 dnů od převzetí vrátit – viz <a href="' + CONFIG.SITE + '/odstoupit-od-smlouvy/">odstoupení od smlouvy</a>.</p>' +
    '<p>Veronika / Mám se.<br>' + CONFIG.OWNER_EMAIL + '</p></div>';

  const opts = {
    to: o.email,
    subject: 'Mám se. – objednávka č. ' + vs + ' (QR platba)',
    htmlBody: html,
    name: CONFIG.SENDER_NAME,
    replyTo: CONFIG.OWNER_EMAIL,
  };
  if (qrBlob) opts.inlineImages = { qrCode: qrBlob };
  MailApp.sendEmail(opts);
}

/* ------------------------------------------------------------------ */
/*  Kontaktní formulář                                                 */
/* ------------------------------------------------------------------ */

function handleContact_(d) {
  const str = (v, max) => String(v == null ? '' : v).trim().slice(0, max);
  const jmeno = str(d.jmeno, 100), email = str(d.email, 120), telefon = str(d.telefon, 30);
  const sluzba = str(d.sluzba, 100), zprava = str(d.zprava, 2000);
  if (jmeno.length < 2) throw userError_('Vyplňte prosím jméno.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw userError_('Zadejte prosím platný e-mail.');
  if (zprava.length < 3) throw userError_('Napište prosím zprávu.');
  if (d.souhlas !== true) throw userError_('Je nutný souhlas se zpracováním osobních údajů.');

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(CONFIG.SHEET_CONTACT) || createContactSheet_(ss);
  sheet.appendRow([Utilities.formatDate(new Date(), CONFIG.TZ, 'dd.MM.yyyy HH:mm'), jmeno, email, telefon, sluzba, zprava]);

  // Zpráv je málo, takže Veronice chodí e-mail (objednávky ne – šetří kvótu).
  try {
    MailApp.sendEmail({
      to: CONFIG.OWNER_EMAIL,
      replyTo: email,
      name: CONFIG.SENDER_NAME + ' web',
      subject: 'Nová zpráva z webu od ' + jmeno,
      body: 'Jméno: ' + jmeno + '\nE-mail: ' + email + '\nTelefon: ' + telefon + '\nZájem o: ' + sluzba + '\n\n' + zprava,
    });
  } catch (err) { console.error(err); }
  return json_({ ok: true });
}

/* ------------------------------------------------------------------ */
/*  Produkty                                                           */
/* ------------------------------------------------------------------ */

function activeProducts_() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(CONFIG.SHEET_PRODUCTS);
  if (!sheet || sheet.getLastRow() < 2) return [];
  const rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, 7).getValues();
  return rows
    .filter(r => r[0] !== '' && String(r[6]).trim().toUpperCase() === 'ANO')
    .map(r => ({
      id: String(r[0]).trim(),
      nazev: String(r[1]).trim(),
      popis: String(r[2]).trim(),
      cena: Number(r[3]),
      varianty: String(r[4]).split(',').map(s => s.trim()).filter(Boolean),
      obrazek: String(r[5]).trim(),
    }))
    .filter(p => isFinite(p.cena) && p.cena > 0);
}

/* ------------------------------------------------------------------ */
/*  Jednorázové nastavení tabulky – spusťte ručně jednou               */
/* ------------------------------------------------------------------ */

function setupSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  let orders = ss.getSheetByName(CONFIG.SHEET_ORDERS) || ss.insertSheet(CONFIG.SHEET_ORDERS);
  const head = ['Datum', 'VS', 'Stav', 'Jmeno', 'Email', 'Telefon', 'Doprava', 'Adresa_Pobocka', 'Polozky', 'Celkem_CZK', 'Poznamka'];
  orders.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold').setBackground('#f3ece3');
  orders.setFrozenRows(1);
  // Text formát: telefon začínající „+" ani poznámka s „=" se nikdy nevyhodnotí jako vzorec
  orders.getRange('A2:B').setNumberFormat('@');
  orders.getRange('D2:I').setNumberFormat('@');
  orders.getRange('K2:K').setNumberFormat('@');
  orders.getRange('C2:C1000').setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList(CONFIG.STATUSES, true).setAllowInvalid(false).build());
  orders.setConditionalFormatRules([
    SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo('Čeká na platbu').setBackground('#fde9c9').setRanges([orders.getRange('C2:C1000')]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo('Zaplaceno').setBackground('#cfe8d5').setRanges([orders.getRange('C2:C1000')]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo('Odesláno').setBackground('#cfe0f1').setRanges([orders.getRange('C2:C1000')]).build(),
    SpreadsheetApp.newConditionalFormatRule().whenTextEqualTo('Zrušeno').setBackground('#e6e6e6').setRanges([orders.getRange('C2:C1000')]).build(),
  ]);
  orders.setColumnWidths(1, 11, 130);
  orders.setColumnWidth(9, 280);

  let prod = ss.getSheetByName(CONFIG.SHEET_PRODUCTS);
  if (!prod) {
    prod = ss.insertSheet(CONFIG.SHEET_PRODUCTS);
    prod.getRange(1, 1, 1, 7).setValues([['ID', 'Nazev', 'Popis', 'Cena_CZK', 'Varianty', 'Obrazek_URL', 'Aktivni']])
      .setFontWeight('bold').setBackground('#f3ece3');
    prod.getRange(2, 1, 1, 7).setValues([['mikina', 'Mikina Mám se.', 'Pohodlná mikina s tečkou.', 1290, 'S/M,L/XL', '', 'ANO']]);
    prod.getRange('A2:B').setNumberFormat('@');
    prod.setFrozenRows(1);
  }
  if (!ss.getSheetByName(CONFIG.SHEET_CONTACT)) createContactSheet_(ss);

  const first = ss.getSheetByName('List 1') || ss.getSheetByName('Sheet1');
  if (first && ss.getSheets().length > 1) ss.deleteSheet(first);
}

function createContactSheet_(ss) {
  const s = ss.insertSheet(CONFIG.SHEET_CONTACT);
  s.getRange(1, 1, 1, 6).setValues([['Datum', 'Jmeno', 'Email', 'Telefon', 'Zajem_o', 'Zprava']]).setFontWeight('bold').setBackground('#f3ece3');
  s.setFrozenRows(1);
  s.getRange('A2:F').setNumberFormat('@');
  return s;
}

/** Zkušební spuštění z editoru: ověří VS, SPD řetězec a odeslání e-mailu na OWNER_EMAIL. */
function testOrder() {
  const fake = {
    jmeno: 'Test Testovic', email: CONFIG.OWNER_EMAIL, telefon: '+420777123456', souhlas: true,
    doprava: 'zasilkovna', adresa: 'Z-BOX Troubsko, Jihlavská', poznamka: 'testovací objednávka',
    items: [{ id: 'mikina', variant: 'S/M', qty: 1 }],
  };
  console.log(handleOrder_(fake).getContent());
}

/* ------------------------------------------------------------------ */

function userError_(msg) { const e = new Error(msg); e.userMessage = msg; return e; }
function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
