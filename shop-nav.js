// Weave pages by the word each one lists its pieces by (its data-term); first match wins.
window.MSH_WEAVES = {ajrakh: ['ajrakh', 'Ajrakh Sarees'], bandhani: ['bandhani', 'Bandhani Sarees'], batik: ['batik', 'Batik Sarees'], chiffon: ['chiffon', 'Chiffon Sarees'], dola: ['dola-silk', 'Dola Silk Sarees'], khaddi: ['khaddi-georgette', 'Khaddi Georgette Sarees'], georgette: ['georgette', 'Georgette Sarees'], kalamkari: ['kalamkari', 'Kalamkari Sarees'], katan: ['katan', 'Katan Sarees'], kota: ['kota-doria', 'Kota Doria Sarees'], madhubani: ['madhubani', 'Madhubani Sarees'], mangalgiri: ['mangalgiri', 'Mangalgiri Sarees'], modal: ['modal-silk', 'Modal Silk Sarees'], mothra: ['mothra', 'Mothra Sarees'], muga: ['muga-silk', 'Muga Silk Sarees']};
window.mshWeave = text => { const t = String(text || '').toLowerCase(), k = Object.keys(window.MSH_WEAVES).find(w => t.includes(w)); return k ? window.MSH_WEAVES[k] : null; };
// Shared shop navigation: phone bar, and cart count / currency on pages without their own.
(function () {
  const src = document.currentScript.getAttribute('src'), root = src.slice(0, -'shop-nav.js'.length) || './';
  const index = document.getElementById('shop-page');
  const bar = document.createElement('div'); // not <nav>: index and about style every <nav>
  bar.className = 'msh-bar';
  bar.setAttribute('role', 'navigation');
  bar.setAttribute('aria-label', 'Quick links');
  bar.innerHTML = [['Home', '', '⌂'], ['Shop', '#open-shop', '▦'], ['Search', '#open-search', '⌕'], ['Cart', '#open-cart', '🛍'], ['Account', '#open-account', '◯']]
    .map(([n, hash, icon]) => `<a href="${root}${hash}" data-n="${n}"><i aria-hidden="true">${icon}</i>${n}${n === 'Cart' ? '<b class="msh-count"></b>' : ''}</a>`).join('');
  document.body.appendChild(bar);

  const count = () => {
    let n = 0;
    try { n = JSON.parse(localStorage.getItem('msh_cart') || '[]').length; } catch (e) {}
    document.querySelectorAll('.msh-count').forEach(el => { el.textContent = n || ''; if (el.id) el.style.display = n ? 'flex' : 'none'; });
  };
  count();
  window.addEventListener('pageshow', count);
  window.addEventListener('storage', count);

  const el = id => document.getElementById(id);
  const mark = () => {
    let on = /product\.html|\/sarees?\//.test(location.pathname) ? 'Shop' : '';
    if (index) on = el('cart-drawer').classList.contains('on') ? 'Cart'
      : el('account-modal').style.display === 'block' ? 'Account'
      : index.style.display !== 'block' ? 'Home'
      : el('sp-side').classList.contains('open') || document.activeElement === el('sp-search') ? 'Search' : 'Shop';
    bar.querySelectorAll('a').forEach(a => a.dataset.n === on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  };
  mark();
  if (index) {
    const watch = new MutationObserver(mark);
    ['cart-drawer', 'account-modal', 'shop-page', 'sp-side'].forEach(id => watch.observe(el(id), { attributes: true, attributeFilter: ['class', 'style'] }));
    document.addEventListener('focusin', mark);
    document.addEventListener('focusout', () => setTimeout(mark));
  }

  const cur = document.querySelector('#currency-toggle[data-msh]');
  if (!cur) return;
  const read = (store, key) => { try { return window[store].getItem(key); } catch (e) { return null; } };
  const shown = () => read('localStorage', 'msh_currency') || (read('sessionStorage', 'msh_geo') === 'AU' ? 'AU' : 'IN');
  const label = () => { cur.textContent = shown() === 'AU' ? '🇦🇺 AUD' : '🇮🇳 INR'; };
  label();
  cur.addEventListener('click', () => { try { localStorage.setItem('msh_currency', shown() === 'AU' ? 'IN' : 'AU'); } catch (e) {} location.reload(); });
  // Weave and product pages look the country up themselves; only the weave list needs it done here.
  setTimeout(label, 1500);
  if (cur.dataset.msh === 'lookup' && !read('localStorage', 'msh_currency') && !read('sessionStorage', 'msh_geo'))
    fetch('https://ipapi.co/json/').then(r => r.json()).then(j => { sessionStorage.setItem('msh_geo', j.country_code); label(); }).catch(() => {});
})();
