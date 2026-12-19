# Mám se. (mam-se.cz) – web a e-shop

Statický web na GitHub Pages + Google Apps Script + Google Sheets. Provoz zdarma.

## Struktura
- `content/*.html` – texty stránek (sem vložit obsah z Webnode; hlavička/patička se doplní sama)
- `src/assets/` – `config.js` (nastavení e-shopu), `products.json` (katalog), `app.js` (košík, QR), obrázky
- `src/build.mjs` – generátor; výstup jde do `docs/` (to je to, co se publikuje)
- `apps-script/Code.gs` – backend (kopírovat do Apps Scriptu)

Po každé změně: `npm install` (jednou) a `npm run build`, pak commit včetně `docs/`.
Náhled lokálně: `npm run serve` → http://localhost:8080

## Fáze 1 – obsah z Webnode
1. Do `content/` vložte texty ze všech stránek (HTML: `<p>`, `<h2>`, `<ul>`, `<img src="/assets/img/…">`).
2. Fotografie uložte do `src/assets/img/`.
3. Právní stránky jsou **návrhy** – nechte je před spuštěním zkontrolovat.

## Fáze 2 – backend
1. Pod mam.se.tecka@gmail.com vytvořte Google Tabulku **Objednavky_MamSe**.
2. Rozšíření → Apps Script, vložte `apps-script/Code.gs`.
3. Do `CONFIG` doplňte `IBAN` (bez mezer) a `ACCOUNT_DISPLAY`.
4. Spusťte funkci `setupSheet` (vytvoří listy Objednavky, Produkty, Kontakt, dropdown Stavu).
5. Nasadit → Nové nasazení → Webová aplikace: spustit jako **já**, přístup **kdokoli**. Zkopírujte URL (…/exec).
6. Spusťte `testOrder` – přijde e-mail s QR a přibude řádek v tabulce.

## Fáze 3 – napojení
1. V `src/assets/config.js` vyplňte `SCRIPT_URL`, `IBAN` a `ACCOUNT_DISPLAY` (stejné jako v Code.gs).
2. Produkty udržujte shodně v `products.json` i na listu **Produkty** (id, název, cena, varianty). Server si cenu vždy bere z listu Produkty, takže ji zákazník nemůže podvrhnout.
3. Otestujte objednávku a naskenujte QR v bankovní aplikaci (částka, VS, účet).
4. Nové objednávky: Tabulky → Nástroje → Pravidla oznámení → „Při změně".

## Fáze 4 – spuštění
1. GitHub: nový repozitář, push, Settings → Pages → Branch `main`, složka `/docs`, Custom domain `mam-se.cz`, Enforce HTTPS.
2. U registrátora: A záznamy pro `@` na 185.199.108.153, 185.199.109.153, 185.199.110.153, 185.199.111.153; CNAME `www` → `<uživatel>.github.io`.
3. HTTPS se aktivuje do pár hodin po propagaci DNS.

## Poznámky
- Po změně kódu v Apps Scriptu je nutné vytvořit **novou verzi nasazení**, jinak běží stará.
- Gmail limit 100 e-mailů/24 h: objednávky posílají jen e-mail zákazníkovi; kontaktní formulář posílá jeden e-mail Veronice.
- Zásilkovna: pole pro výdejní místo je textové. Widget Zásilkovny (vyžaduje API klíč) lze doplnit později.
- URL podstránek se mohou lišit od Webnode; případné staré odkazy ověřte a doplňte.
