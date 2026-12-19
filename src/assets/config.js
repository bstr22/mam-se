// Nastavení e-shopu – vyplňte po nasazení Apps Scriptu a doplňte IBAN.
window.MAMSE = {
  // URL webové aplikace (končí na /exec)
  SCRIPT_URL: '',
  // Musí být shodné s CONFIG.IBAN v Code.gs (bez mezer)
  IBAN: 'DOPLNIT_IBAN',
  ACCOUNT_DISPLAY: 'DOPLNIT_CISLO_UCTU',
  // Ceny dopravy jsou jen informativní, pro platbu platí hodnoty z Code.gs
  SHIPPING: [
    { id: 'zasilkovna', name: 'Zásilkovna – výdejní místo', price: 89, needsAddress: true,
      addressLabel: 'Výdejní místo Zásilkovny (název nebo adresa pobočky)' },
    { id: 'osobne', name: 'Osobní odběr – Brno / Troubsko', price: 0, needsAddress: false },
  ],
};
