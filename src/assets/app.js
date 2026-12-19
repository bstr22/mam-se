(() => {
  'use strict';
  const C = window.MAMSE || {};
  const $ = (s, r = document) => r.querySelector(s);
  const kc = n => new Intl.NumberFormat('cs-CZ').format(n).replace(/\s/g, '\u00a0') + '\u00a0Kč';
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const KEY = 'mamse_cart_v1';

  /* ---------- košík v localStorage ---------- */
  const readCart = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } };
  let cart = readCart();
  const saveCart = () => { try { localStorage.setItem(KEY, JSON.stringify(cart)); } catch (e) { /* soukromý režim */ } badge(); };
  function badge() {
    const n = cart.reduce((s, i) => s + i.qty, 0);
    document.querySelectorAll('[data-cart-count]').forEach(el => { el.textContent = n; el.hidden = !n; });
  }

  /* ---------- mobilní menu ---------- */
  const burger = $('#menu-toggle');
  if (burger) burger.addEventListener('click', () => {
    const nav = $('#menu');
    const open = nav.classList.toggle('hidden');
    burger.setAttribute('aria-expanded', String(!open));
  });

  /* ---------- POST na Apps Script (text/plain = bez CORS preflightu) ---------- */
  async function post(payload) {
    if (!C.SCRIPT_URL) throw new Error('Odesílání zatím není nastaveno. Napište prosím na mam.se.tecka@gmail.com.');
    const res = await fetch(C.SCRIPT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!data.ok) throw new Error(data.error || 'Něco se nepovedlo.');
    return data;
  }

  /* ---------- kontaktní formulář ---------- */
  const cf = $('#contact-form');
  if (cf) cf.addEventListener('submit', async e => {
    e.preventDefault();
    const msg = $('#contact-msg'), btn = $('button[type=submit]', cf), f = new FormData(cf);
    btn.disabled = true; msg.className = 'mt-3 text-sm'; msg.textContent = 'Odesílám…';
    try {
      await post({
        type: 'kontakt', jmeno: f.get('jmeno'), email: f.get('email'), telefon: f.get('telefon'),
        sluzba: f.get('sluzba'), zprava: f.get('zprava'), souhlas: f.get('souhlas') === 'on', website: f.get('website'),
      });
      cf.reset(); msg.className = 'mt-3 text-sm font-semibold text-pine'; msg.textContent = 'Děkuji, zpráva je odeslána. Ozvu se co nejdřív.';
    } catch (err) { msg.className = 'mt-3 text-sm font-semibold text-red-700'; msg.textContent = err.message; }
    btn.disabled = false;
  });

  /* ---------- e-shop ---------- */
  const shop = $('#shop');
  if (!shop) { badge(); return; }

  let products = [];
  let shipId = (C.SHIPPING && C.SHIPPING[0] && C.SHIPPING[0].id) || '';
  const shipping = () => (C.SHIPPING || []).find(s => s.id === shipId) || { price: 0, name: '' };
  const prod = id => products.find(p => p.id === id);

  fetch('/assets/products.json').then(r => r.json()).then(list => {
    products = list;
    // zahodit z košíku položky, které už neexistují
    cart = cart.filter(i => prod(i.id));
    saveCart(); renderCatalog(); renderCart();
  }).catch(() => { $('#catalog').innerHTML = '<p>Katalog se nepodařilo načíst. Zkuste to prosím později.</p>'; });

  function renderCatalog() {
    $('#catalog').innerHTML = products.map(p => `
      <article class="flex flex-col overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-stone-200">
        <img src="${esc(p.obrazek)}" alt="${esc(p.nazev)}" class="aspect-square w-full object-cover" loading="lazy">
        <div class="flex flex-1 flex-col p-5">
          <h3 class="font-display text-xl font-bold">${esc(p.nazev)}</h3>
          <p class="mt-1 flex-1 text-sm text-stone-600">${esc(p.popis)}</p>
          <p class="mt-3 text-lg font-bold text-pine">${kc(p.cena)}</p>
          <div class="mt-3 flex gap-2">
            ${p.varianty && p.varianty.length ? `<select class="field mt-0 w-auto" aria-label="Varianta" data-variant="${esc(p.id)}">${p.varianty.map(v => `<option>${esc(v)}</option>`).join('')}</select>` : ''}
            <button type="button" class="btn flex-1 !px-4 !py-2" data-add="${esc(p.id)}">Do košíku</button>
          </div>
        </div>
      </article>`).join('');
  }

  $('#catalog').addEventListener('click', e => {
    const b = e.target.closest('[data-add]'); if (!b) return;
    const id = b.dataset.add, sel = $(`[data-variant="${id}"]`);
    const variant = sel ? sel.value : '';
    const ex = cart.find(i => i.id === id && i.variant === variant);
    if (ex) ex.qty = Math.min(20, ex.qty + 1); else cart.push({ id, variant, qty: 1 });
    saveCart(); renderCart();
    b.textContent = 'Přidáno ✓'; setTimeout(() => { b.textContent = 'Do košíku'; }, 1200);
  });

  function subtotal() { return cart.reduce((s, i) => s + (prod(i.id) ? prod(i.id).cena * i.qty : 0), 0); }

  function renderCart() {
    const box = $('#cart-items');
    if (!cart.length) {
      box.innerHTML = '<p class="text-stone-600">Košík je zatím prázdný.</p>';
      $('#checkout').hidden = true; return;
    }
    $('#checkout').hidden = false;
    box.innerHTML = cart.map((i, idx) => {
      const p = prod(i.id);
      return `<div class="flex items-center gap-3 border-b border-stone-200 py-3">
        <div class="flex-1"><div class="font-semibold">${esc(p.nazev)}</div>
          <div class="text-sm text-stone-600">${i.variant ? esc(i.variant) + ' · ' : ''}${kc(p.cena)} / ks</div></div>
        <div class="flex items-center gap-1">
          <button type="button" class="h-8 w-8 rounded-full border border-stone-300" data-dec="${idx}" aria-label="Ubrat kus">−</button>
          <span class="w-6 text-center" aria-live="polite">${i.qty}</span>
          <button type="button" class="h-8 w-8 rounded-full border border-stone-300" data-inc="${idx}" aria-label="Přidat kus">+</button>
        </div>
        <div class="w-24 text-right font-semibold">${kc(p.cena * i.qty)}</div>
        <button type="button" class="text-stone-500 hover:text-red-700" data-del="${idx}" aria-label="Odebrat položku">✕</button>
      </div>`;
    }).join('');

    $('#ship-options').innerHTML = (C.SHIPPING || []).map(s => `
      <label class="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-stone-300 bg-white p-3 has-[:checked]:border-pine has-[:checked]:ring-1 has-[:checked]:ring-pine">
        <span><input type="radio" name="doprava" value="${esc(s.id)}" ${s.id === shipId ? 'checked' : ''} class="mr-2 accent-[#2f5d50]">${esc(s.name)}</span>
        <span class="font-semibold">${s.price ? kc(s.price) : 'zdarma'}</span></label>`).join('');
    updateTotals();
  }

  function updateTotals() {
    const s = shipping();
    $('#t-sub').textContent = kc(subtotal());
    $('#t-ship').textContent = s.price ? kc(s.price) : 'zdarma';
    $('#t-total').textContent = kc(subtotal() + s.price);
    const needs = !!s.needsAddress, wrap = $('#addr-wrap'), inp = $('#adresa');
    wrap.hidden = !needs; inp.required = needs;
    $('#addr-label').textContent = s.addressLabel || 'Adresa';
  }

  $('#cart-items').addEventListener('click', e => {
    const t = e.target.closest('button'); if (!t) return;
    const idx = ['inc', 'dec', 'del'].map(k => t.dataset[k]).find(v => v !== undefined);
    if (idx === undefined) return;
    const item = cart[+idx]; if (!item) return;
    if (t.dataset.inc !== undefined) item.qty = Math.min(20, item.qty + 1);
    if (t.dataset.dec !== undefined) item.qty = Math.max(1, item.qty - 1);
    if (t.dataset.del !== undefined) cart.splice(+idx, 1);
    saveCart(); renderCart();
  });
  $('#ship-options').addEventListener('change', e => { if (e.target.name === 'doprava') { shipId = e.target.value; updateTotals(); } });

  $('#order-form').addEventListener('submit', async e => {
    e.preventDefault();
    const form = e.target, f = new FormData(form), err = $('#order-err'), btn = $('#order-btn');
    err.textContent = '';
    if (!cart.length) return;
    btn.disabled = true; btn.textContent = 'Odesílám…';
    try {
      const s = shipping();
      const data = await post({
        items: cart.map(({ id, variant, qty }) => ({ id, variant, qty })),
        doprava: s.id, adresa: s.needsAddress ? f.get('adresa') : 'Osobní odběr',
        jmeno: f.get('jmeno'), email: f.get('email'), telefon: f.get('telefon'),
        poznamka: f.get('poznamka'), souhlas: f.get('souhlas') === 'on', website: f.get('website'),
      });
      cart = []; saveCart(); showConfirmation(data, f.get('email'));
    } catch (ex) {
      err.textContent = ex.message; btn.disabled = false; btn.textContent = 'Odeslat objednávku';
    }
  });

  function showConfirmation(d, email) {
    let qrSvg = '';
    try {
      const qr = qrcode(0, 'M'); qr.addData(d.spd); qr.make();
      qrSvg = qr.createSvgTag({ scalable: true, margin: 2 });
    } catch (e) { /* QR se nezobrazí, údaje k platbě zůstanou */ }
    shop.innerHTML = `
      <section class="mx-auto max-w-2xl rounded-2xl bg-white p-6 shadow-sm ring-1 ring-stone-200 sm:p-8">
        <h2 class="font-display text-3xl font-bold text-pine">Děkuji za objednávku!</h2>
        <p class="mt-2">Objednávka <b>č. ${esc(d.vs)}</b> je přijatá. ${d.mailSent ? `Potvrzení s QR kódem jsem poslala na <b>${esc(email)}</b>.` : 'Potvrzovací e-mail se nepodařilo odeslat, údaje k platbě máte níže – prosím uložte si je.'}</p>
        <div class="mt-6 grid gap-6 sm:grid-cols-2">
          <div class="mx-auto w-full max-w-[240px]" role="img" aria-label="QR kód pro platbu">${qrSvg}</div>
          <dl class="space-y-2">
            <div><dt class="text-sm text-stone-500">Částka</dt><dd class="text-xl font-bold">${kc(d.total)}</dd></div>
            <div><dt class="text-sm text-stone-500">Číslo účtu</dt><dd class="font-semibold">${esc(C.ACCOUNT_DISPLAY || '')}</dd></div>
            <div><dt class="text-sm text-stone-500">Variabilní symbol</dt><dd class="font-semibold">${esc(d.vs)}</dd></div>
            <div><dt class="text-sm text-stone-500">Zpráva pro příjemce</dt><dd>Mam se objednavka ${esc(d.vs)}</dd></div>
          </dl>
        </div>
        <p class="mt-6 text-sm text-stone-600">Naskenujte QR kód v mobilním bankovnictví. Po připsání platby zásilku odešlu.</p>
        <p class="mt-6"><a class="btn-alt" href="/">Zpět na úvod</a></p>
      </section>`;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  badge();
})();
