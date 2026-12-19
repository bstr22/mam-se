// Generátor statických stránek: content/*.html + šablona -> docs/<slug>/index.html
import { readFileSync, writeFileSync, mkdirSync, cpSync, rmSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'docs');
const SITE = 'https://mam-se.cz';

const FOOTER = 'Veronika Stránská / Mám se. | IČO: 30004926 | Nejsem plátce DPH | Sídlo: Jihlavská 761/52, 664 41, Troubsko | E-mail: <a class="underline" href="mailto:mam.se.tecka@gmail.com">mam.se.tecka@gmail.com</a>';

// Menu a podstránky. slug '' = hlavní stránka
const PAGES = [
  { slug: '', title: 'Mám se. Tečka.', menu: 'Úvod', desc: 'Mám se. – koučink, mentoring, workshopy a merch od Veroniky Stránské.' },
  { slug: 'o-mam-se', title: 'O Mám se.', menu: 'O Mám se.' },
  { slug: 'koucink-mentoring-a-pruvodcovstvi', title: 'Koučink, mentoring a průvodcovství', menu: 'Koučink, mentoring a průvodcovství' },
  { slug: 'cenik', title: 'Ceník', menu: 'Ceník' },
  { slug: 'workshopy-akce-a-kurzy', title: 'Workshopy, akce a kurzy', menu: 'Workshopy, akce a kurzy' },
  { slug: 'no-dovol-si', title: 'No, dovol si!', menu: 'No, dovol si!' },
  { slug: 'smysluplne-spoluprace', title: 'Smysluplné spolupráce', menu: 'Smysluplné spolupráce' },
  { slug: 'portfolio', title: 'Portfolio', menu: 'Portfolio' },
  { slug: 'kdo-jsem', title: 'Kdo jsem', menu: 'Kdo jsem' },
  { slug: 'reference', title: 'Reference', menu: 'Reference' },
  { slug: 'kontakt', title: 'Kontakt', menu: 'Kontakt' },
  { slug: 'merch', title: 'Merch', menu: 'Merch', shop: true, desc: 'Merch Mám se. – objednávka s platbou přes QR Platbu.' },
  { slug: 'obchodni-podminky', title: 'Obchodní podmínky', legal: true },
  { slug: 'ochrana-osobnich-udaju', title: 'Ochrana osobních údajů', legal: true },
  { slug: 'odstoupit-od-smlouvy', title: 'Odstoupení od smlouvy', legal: true },
];
const SERVICES = PAGES.filter(p => ['koucink-mentoring-a-pruvodcovstvi', 'workshopy-akce-a-kurzy', 'no-dovol-si', 'smysluplne-spoluprace', 'cenik', 'portfolio'].includes(p.slug));

const url = slug => (slug ? `/${slug}/` : '/');
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

function layout(page, body) {
  const nav = PAGES.filter(p => p.menu).map(p =>
    `<a href="${url(p.slug)}" class="block rounded px-3 py-2 hover:bg-pine-light lg:inline-block${p.slug === page.slug ? ' font-bold text-pine' : ''}"${p.slug === page.slug ? ' aria-current="page"' : ''}>${p.menu}</a>`).join('\n');
  const title = page.slug === '' ? page.title : `${page.title} | Mám se.`;
  const desc = page.desc || `${page.title} – Mám se., Veronika Stránská.`;
  return `<!doctype html>
<html lang="cs">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${SITE}${url(page.slug)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:locale" content="cs_CZ">
<link rel="icon" href="/assets/img/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/assets/style.css">
</head>
<body class="bg-cream font-sans text-ink antialiased">
<a href="#obsah" class="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:bg-white focus:p-2">Přeskočit na obsah</a>
<header class="sticky top-0 z-40 border-b border-stone-200 bg-cream/95 backdrop-blur">
  <div class="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
    <a href="/" class="font-display text-2xl font-bold text-pine">Mám se<span class="text-coral">.</span></a>
    <div class="flex items-center gap-2">
      <a href="/merch/" class="relative rounded-full px-3 py-2 hover:bg-pine-light" aria-label="Košík">🛒<span data-cart-count hidden class="absolute -right-1 -top-1 min-w-[1.25rem] rounded-full bg-coral px-1 text-center text-xs font-bold text-white"></span></a>
      <button id="menu-toggle" class="rounded border border-stone-300 px-3 py-2 lg:hidden" aria-controls="menu" aria-expanded="false">Menu</button>
    </div>
  </div>
  <nav id="menu" class="hidden border-t border-stone-200 px-4 pb-3 text-sm lg:block lg:border-0 lg:pb-2" aria-label="Hlavní menu">
    <div class="mx-auto max-w-6xl lg:flex lg:flex-wrap lg:gap-x-1">
${nav}
    </div>
  </nav>
</header>
<main id="obsah">
${body}
</main>
<footer class="mt-16 bg-pine text-sm text-white">
  <div class="mx-auto max-w-6xl space-y-3 px-4 py-8">
    <p>${FOOTER}</p>
    <p class="space-x-4"><a class="underline" href="/obchodni-podminky/">Obchodní podmínky</a><a class="underline" href="/ochrana-osobnich-udaju/">Ochrana osobních údajů</a><a class="underline" href="/odstoupit-od-smlouvy/">Odstoupit od smlouvy</a></p>
  </div>
</footer>
<script src="/assets/config.js"></script>${page.shop ? '\n<script src="/assets/qrcode.js"></script>' : ''}
<script src="/assets/app.js" defer></script>
</body>
</html>
`;
}

const content = name => readFileSync(join(root, 'content', `${name}.html`), 'utf8');
const wrap = (title, inner) => `<div class="mx-auto max-w-3xl px-4 py-12">
<h1 class="font-display text-4xl font-bold text-pine">${title}</h1>
<div class="prose-ms mt-6">
${inner}
</div>
</div>`;

const contactForm = `<form id="contact-form" class="space-y-4" novalidate>
  <div class="grid gap-4 sm:grid-cols-2">
    <div><label class="label" for="c-jmeno">Jméno a příjmení</label><input class="field" id="c-jmeno" name="jmeno" required autocomplete="name"></div>
    <div><label class="label" for="c-email">E-mail</label><input class="field" id="c-email" name="email" type="email" required autocomplete="email"></div>
    <div><label class="label" for="c-tel">Telefon <span class="font-normal text-stone-500">(nepovinné)</span></label><input class="field" id="c-tel" name="telefon" type="tel" autocomplete="tel"></div>
    <div><label class="label" for="c-sluzba">Mám zájem o</label>
      <select class="field" id="c-sluzba" name="sluzba"><option>Koučink / mentoring</option><option>Workshop / kurz</option><option>No, dovol si!</option><option>Spolupráce</option><option>Něco jiného</option></select></div>
  </div>
  <div><label class="label" for="c-zprava">Zpráva</label><textarea class="field" id="c-zprava" name="zprava" rows="5" required></textarea></div>
  <div class="hidden" aria-hidden="true"><label>Web <input name="website" tabindex="-1" autocomplete="off"></label></div>
  <label class="flex items-start gap-2 text-sm"><input type="checkbox" name="souhlas" required class="mt-1 accent-[#2f5d50]"><span>Souhlasím se zpracováním osobních údajů za účelem vyřízení dotazu (<a class="underline" href="/ochrana-osobnich-udaju/">více</a>).</span></label>
  <button class="btn" type="submit">Odeslat zprávu</button>
  <p id="contact-msg" role="status" class="mt-3 text-sm"></p>
</form>`;

function home() {
  return `<section class="bg-pine-light">
  <div class="mx-auto max-w-6xl px-4 py-16 sm:py-24">
    <h1 class="font-display text-5xl font-bold leading-tight text-pine sm:text-7xl">Mám se<span class="text-coral">.</span> Tečka<span class="text-coral">.</span></h1>
    <div class="prose-ms mt-6 max-w-2xl text-lg">${content('uvod')}</div>
    <p class="mt-8 flex flex-wrap gap-3"><a class="btn" href="/merch/">Objednat merch</a><a class="btn-alt" href="/kontakt/">Napsat mi</a></p>
  </div>
</section>
<section class="mx-auto max-w-6xl px-4 py-14">
  <div class="rounded-2xl bg-coral p-8 text-white sm:p-10">
    <h2 class="font-display text-3xl font-bold">Merch Mám se. je tady</h2>
    <p class="mt-2 max-w-2xl">Objednejte si mikinu nebo tričko s tečkou. Zaplatíte jednoduše QR kódem v bankovní aplikaci.</p>
    <p class="mt-5"><a class="inline-block rounded-full bg-white px-6 py-3 font-semibold text-coral-dark hover:bg-cream" href="/merch/">Do e-shopu</a></p>
  </div>
</section>
<section class="mx-auto max-w-6xl px-4">
  <div class="rounded-2xl bg-white p-8 ring-1 ring-stone-200 sm:p-10">
    <h2 class="font-display text-3xl font-bold text-pine">Kurz No, dovol si!</h2>
    <div class="prose-ms mt-3 max-w-2xl">${content('home-kurz')}</div>
    <p class="mt-5"><a class="btn-alt" href="/no-dovol-si/">Zjistit víc</a></p>
  </div>
</section>
<section class="mx-auto max-w-6xl px-4 py-14">
  <h2 class="font-display text-3xl font-bold text-pine">Čím můžu být nápomocná</h2>
  <div class="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
${SERVICES.map(s => `    <a href="${url(s.slug)}" class="rounded-2xl bg-white p-6 ring-1 ring-stone-200 transition hover:-translate-y-0.5 hover:ring-pine"><h3 class="font-display text-xl font-bold">${s.title}</h3><span class="mt-2 inline-block text-coral-dark">Více →</span></a>`).join('\n')}
  </div>
</section>
<section class="mx-auto max-w-3xl px-4 pb-4" id="kontakt-form">
  <h2 class="font-display text-3xl font-bold text-pine">Ozvěte se</h2>
  <p class="mb-6 mt-2">Napište mi a domluvíme se na nezávazné konzultaci nebo rezervaci.</p>
  ${contactForm}
</section>`;
}

function shopPage() {
  return `<div class="mx-auto max-w-6xl px-4 py-12" id="shop">
  <h1 class="font-display text-4xl font-bold text-pine">Merch</h1>
  <p class="mt-2 text-stone-700">Ceny jsou konečné, nejsem plátce DPH. Platba převodem přes QR Platbu.</p>
  <div id="catalog" class="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3"></div>

  <section class="mt-14" aria-labelledby="kosik-h">
    <h2 id="kosik-h" class="font-display text-3xl font-bold text-pine">Košík</h2>
    <div id="cart-items" class="mt-4"></div>
    <div id="checkout" hidden class="mt-8 grid gap-8 lg:grid-cols-2">
      <form id="order-form" class="space-y-4 rounded-2xl bg-white p-6 ring-1 ring-stone-200">
        <fieldset><legend class="label mb-2">Doprava</legend><div id="ship-options" class="space-y-2"></div></fieldset>
        <div><label class="label" for="jmeno">Jméno a příjmení *</label><input class="field" id="jmeno" name="jmeno" required autocomplete="name"></div>
        <div class="grid gap-4 sm:grid-cols-2">
          <div><label class="label" for="email">E-mail *</label><input class="field" id="email" name="email" type="email" required autocomplete="email"></div>
          <div><label class="label" for="telefon">Telefon *</label><input class="field" id="telefon" name="telefon" type="tel" required autocomplete="tel"></div>
        </div>
        <div id="addr-wrap"><label class="label" for="adresa" id="addr-label">Adresa</label><input class="field" id="adresa" name="adresa"></div>
        <div><label class="label" for="poznamka">Poznámka <span class="font-normal text-stone-500">(nepovinné)</span></label><textarea class="field" id="poznamka" name="poznamka" rows="2" maxlength="500"></textarea></div>
        <div class="hidden" aria-hidden="true"><label>Web <input name="website" tabindex="-1" autocomplete="off"></label></div>
        <label class="flex items-start gap-2 text-sm"><input type="checkbox" name="souhlas" required class="mt-1 accent-[#2f5d50]"><span>Souhlasím s <a class="underline" href="/obchodni-podminky/" target="_blank" rel="noopener">obchodními podmínkami</a> a se zpracováním osobních údajů (<a class="underline" href="/ochrana-osobnich-udaju/" target="_blank" rel="noopener">GDPR</a>). *</span></label>
        <p id="order-err" role="alert" class="text-sm font-semibold text-red-700"></p>
        <button id="order-btn" class="btn w-full" type="submit">Odeslat objednávku</button>
      </form>
      <aside class="h-fit rounded-2xl bg-white p-6 ring-1 ring-stone-200">
        <h3 class="font-display text-xl font-bold">Shrnutí</h3>
        <dl class="mt-4 space-y-2">
          <div class="flex justify-between"><dt>Zboží</dt><dd id="t-sub"></dd></div>
          <div class="flex justify-between"><dt>Doprava</dt><dd id="t-ship"></dd></div>
          <div class="flex justify-between border-t border-stone-200 pt-2 text-xl font-bold"><dt>Celkem</dt><dd id="t-total"></dd></div>
        </dl>
        <p class="mt-4 text-sm text-stone-600">Po odeslání se zobrazí QR kód k platbě a pošleme ho i e-mailem. Odstoupení od smlouvy: <a class="underline" href="/odstoupit-od-smlouvy/">14 dnů</a>.</p>
      </aside>
    </div>
  </section>
</div>`;
}

// ---- build ----
rmSync(out, { recursive: true, force: true });
mkdirSync(join(out, 'assets'), { recursive: true });
cpSync(join(root, 'src/assets'), join(out, 'assets'), { recursive: true, filter: s => !s.endsWith('input.css') });
cpSync(join(root, 'node_modules/qrcode-generator/dist/qrcode.js'), join(out, 'assets/qrcode.js'));
writeFileSync(join(out, 'CNAME'), 'mam-se.cz\n');
writeFileSync(join(out, '.nojekyll'), '');
writeFileSync(join(out, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`);

for (const p of PAGES) {
  let body;
  if (p.slug === '') body = home();
  else if (p.shop) body = shopPage();
  else if (p.slug === 'kontakt') body = wrap(p.title, `${content('kontakt')}\n${contactForm}`);
  else body = wrap(p.title, content(p.slug));
  const dir = join(out, p.slug);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'index.html'), layout(p, body));
}
writeFileSync(join(out, '404.html'), layout({ slug: '404', title: 'Stránka nenalezena' },
  wrap('Stránka nenalezena', '<p>Tahle stránka tu není. <a href="/">Zpět na úvod</a>.</p>')));
writeFileSync(join(out, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${PAGES.map(p => `  <url><loc>${SITE}${url(p.slug)}</loc></url>`).join('\n')}\n</urlset>\n`);
console.log(`Hotovo: ${PAGES.length} stránek -> docs/`);
