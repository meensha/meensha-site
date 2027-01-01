// Weave pages by the word each one lists its pieces by (its data-term); first match wins.
window.MSH_WEAVES = {ajrakh: ['ajrakh', 'Ajrakh Sarees'], bandhani: ['bandhani', 'Bandhani Sarees'], batik: ['batik', 'Batik Sarees'], chiffon: ['chiffon', 'Chiffon Sarees'], dola: ['dola-silk', 'Dola Silk Sarees'], khaddi: ['khaddi-georgette', 'Khaddi Georgette Sarees'], georgette: ['georgette', 'Georgette Sarees'], kalamkari: ['kalamkari', 'Kalamkari Sarees'], katan: ['katan', 'Katan Sarees'], kota: ['kota-doria', 'Kota Doria Sarees'], madhubani: ['madhubani', 'Madhubani Sarees'], mangalgiri: ['mangalgiri', 'Mangalgiri Sarees'], modal: ['modal-silk', 'Modal Silk Sarees'], mothra: ['mothra', 'Mothra Sarees'], muga: ['muga-silk', 'Muga Silk Sarees'], linen: ['cotton-linen', 'Cotton Linen Sarees'], tissue: ['tissue-silk', 'Tissue Silk Sarees'], chinnon: ['chinnon', 'Chinnon Sarees']};
// Hindi name of each weave above (same keys). Show it large with the English name, in <span lang="hi">.
window.MSH_HINDI = {ajrakh: 'अजरख', bandhani: 'बांधनी', batik: 'बाटिक', chiffon: 'शिफ़ॉन', dola: 'डोला सिल्क', khaddi: 'खड्डी जॉर्जेट', georgette: 'जॉर्जेट', kalamkari: 'कलमकारी', katan: 'कतान', kota: 'कोटा डोरिया', madhubani: 'मधुबनी', mangalgiri: 'मंगलगिरि', modal: 'मोडल सिल्क', mothra: 'मोठड़ा', muga: 'मूगा सिल्क', linen: 'कॉटन लिनन', tissue: 'टिश्यू सिल्क', chinnon: 'चिनॉन'};
window.mshHindi = text => { const t = String(text || '').toLowerCase(), k = Object.keys(window.MSH_WEAVES).find(w => t.includes(w)); return k ? window.MSH_HINDI[k] : ''; };
window.mshWeave = text => { const t = String(text || '').toLowerCase(), k = Object.keys(window.MSH_WEAVES).find(w => t.includes(w)); return k ? window.MSH_WEAVES[k] : null; };
// One of six cloth themes (tokens.css [data-msh-theme]) from the item's own words; colour words win.
window.mshTheme = item => {
  const t = (typeof item === 'string' ? item : ['name', 'variant', 'display_variant', 'material', 'display_material', 'pattern'].map(k => (item || {})[k] || '').join(' ')).toLowerCase();
  const rules = [
    ['indigo', /\b(indigo|blue|navy)\b/], ['rani', /\b(rani|pink|red|magenta|maroon|crimson)\b/],
    ['madder', /\b(madder|rust|brown|orange)\b/], ['leaf', /\b(green|olive|mehendi|leaf)\b/],
    ['kora', /\b(kora|ivory|white|cream|beige|natural)\b/], ['muga', /\b(muga|gold|golden|yellow)\b/],
    ['indigo', /\bajrakh\b/], ['rani', /\bbandhani\b/], ['madder', /\bbatik\b/], ['leaf', /\bkalamkari\b/], ['kora', /\b(kota|tussar)\b/]];
  const hit = rules.find(([, re]) => re.test(t));
  return hit ? hit[0] : 'muga';
};
// Small local copy of a stock photo when tools/build_pages.py has made one at least this wide, else the original.
// MSH_THUMBS (saree/pages.js) maps a photo's file name to the widths made.
(function () {
  const src = document.currentScript.getAttribute('src'), root = src.slice(0, -'shop-nav.js'.length) || './';
  window.mshThumb = (url, width) => {
    const file = String(url || '').split('?')[0].split('/').pop();
    const all = window.MSH_THUMBS || {};
    const w = Object.prototype.hasOwnProperty.call(all, file) && all[file].find(x => x >= (width || 0));
    return w ? `${root}saree/img/${file.replace(/\.\w+$/, '')}-${w}.webp` : url;
  };
})();
// One-time movements (tokens.css msh-thread, msh-sheen). Each plays when first seen.
// After drawing new elements call mshWatch(); call mshPlay(el) to play one again (next saree).
(function () {
  window.mshPlay = el => { if (!el) return; el.classList.remove('msh-go'); void el.offsetWidth; el.classList.add('msh-go'); };
  const seen = window.IntersectionObserver && new IntersectionObserver(all => all.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('msh-go'); seen.unobserve(e.target); }
  }), { threshold: .25 });
  window.mshWatch = (root = document) => { if (seen) root.querySelectorAll('.msh-thread:not(.msh-go), .msh-sheen:not(.msh-go)').forEach(el => seen.observe(el)); };
  window.mshWatch();
})();

// Shared shop navigation: phone bar, site-wide search, and cart count / currency on pages without their own.
(function () {
  const src = document.currentScript.getAttribute('src'), root = src.slice(0, -'shop-nav.js'.length) || './';
  if (document.body.hasAttribute('data-msh-no-bar')) return; // a page that wants only the lists above
  const index = document.getElementById('shop-page');
  const bar = document.createElement('div'); // not <nav>: index and about style every <nav>
  bar.className = 'msh-bar';
  bar.setAttribute('role', 'navigation');
  bar.setAttribute('aria-label', 'Quick links');
  // A camera; its star flash and its label are in shop-nav.css.
  const SEAL = '<i class="msh-seal" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M3 9h4.5l1.7-3.5h5.6L16.5 9H21a1.5 1.5 0 0 1 1.5 1.5v10A1.5 1.5 0 0 1 21 22H3a1.5 1.5 0 0 1-1.5-1.5v-10A1.5 1.5 0 0 1 3 9z"/><circle class="l" cx="12" cy="15.5" r="6"/><circle class="c" cx="12" cy="15.5" r="5"/><circle class="l" cx="12" cy="15.5" r="3.3"/></svg></i>';
  const icon = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  bar.innerHTML = [['Home', 'Home', '', 'M4 11l8-7 8 7M6 10v10h12V10'], ['Shop', 'Shop', '#open-shop', 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z'],
    ['Search', 'Search', '#open-search', 'M11 5a6 6 0 1 0 0 12a6 6 0 0 0 0-12zM15.5 15.5L20 20'], ['Cart', 'Cart', '#open-cart', 'M5 8h14l-1 12H6zM9 8V6a3 3 0 0 1 6 0v2'],
    ['Account', 'Account', '#open-account', 'M12 4a4 4 0 1 0 0 8a4 4 0 0 0 0-8zM5 20c1-8 13-8 14 0'], ['Fame', 'Fame', '#weaves-of-fame']]
    .map(([n, label, hash, d]) => `<a href="${root}${hash}" data-n="${n}">${d ? icon(d) : SEAL}<span>${label}</span>${n === 'Cart' ? '<b class="msh-count"></b>' : ''}</a>`).join('');
  document.body.appendChild(bar);
  bar.lastElementChild.setAttribute('aria-label', 'Weaves of Fame');
  // The same camera, as the last item of the header menu.
  document.querySelector('.msh-head .msh-main')?.insertAdjacentHTML('beforeend', `<a class="msh-seal-link" href="${root}#weaves-of-fame" aria-label="Weaves of Fame">${SEAL}</a>`);
  document.documentElement.classList.add('msh-js'); // the new header hides its tools on phones only when this bar exists

  // Site-wide search, loaded on first use. index.html (the page with #shop-page) keeps its own
  // search until it adds <body data-msh-shared-search>.
  const shared = () => !index || document.body.hasAttribute('data-msh-shared-search');
  let loading = false;
  const openFind = words => {
    if (window.mshSearch) return window.mshSearch(words);
    if (loading) return;
    loading = true;
    const s = document.createElement('script');
    s.src = root + 'shop-search.js';
    s.onload = () => window.mshSearch(words);
    s.onerror = () => { loading = false; s.remove(); location.href = root + '#open-search'; };
    document.head.appendChild(s);
  };
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href$="#open-search"], [data-msh-search]');
    if (!a || !shared() || e.button || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    openFind(a.dataset.mshSearch || '');
  });
  const hashFind = () => { if (location.hash === '#open-search' && shared()) openFind(''); };
  addEventListener('hashchange', hashFind);
  setTimeout(hashFind); // after the page's own scripts

  const count = () => {
    let n = 0;
    try { n = JSON.parse(localStorage.getItem('msh_cart') || '[]').length; } catch (e) {}
    document.querySelectorAll('.msh-count').forEach(el => { el.textContent = n || ''; if (el.id) el.style.display = n ? 'flex' : 'none'; });
  };
  count();
  // The bag shows an icon and a number only, so screen readers are told in words. Page scripts write the number.
  document.querySelectorAll('.msh-count').forEach(el => {
    const a = el.closest('a');
    const say = () => { const n = Number(el.textContent) || 0; if (a) a.setAttribute('aria-label', n ? `Cart, ${n} ${n === 1 ? 'piece' : 'pieces'}` : 'Cart'); };
    say();
    new MutationObserver(say).observe(el, { childList: true });
  });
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

  const read = (store, key) => { try { return window[store].getItem(key); } catch (e) { return null; } };
  const shown = () => read('localStorage', 'msh_currency') || (read('sessionStorage', 'msh_geo') === 'AU' ? 'AU' : 'IN');

  // Visitors in Australia see the English logo and Meenakshi as curator (shop-nav.css); everyone else
  // the Hindi logo and Shalini. It follows where the visitor is, not the currency they chose.
  const from = c => {
    if (c !== 'AU') return c;
    document.documentElement.classList.add('msh-from-au');
    document.querySelectorAll('img[src$="badge_176.webp"]').forEach(i => { i.src = root + 'badge_en_176.webp'; });
    const at = location.hash && el(location.hash.slice(1));
    if (at && at.matches('.from-au')) at.scrollIntoView(); // a link to her part of Our Story
    return c;
  };
  const kept = read('sessionStorage', 'msh_geo');
  window.mshCountry = kept ? Promise.resolve(from(kept)) : fetch('https://ipapi.co/json/').then(r => r.json()).then(j => {
    if (j.country_code) sessionStorage.setItem('msh_geo', j.country_code);
    return from(j.country_code);
  }).catch(() => null);

  // Signed in: the first name takes the word under the account icon (header and bar).
  const accounts = [...document.querySelectorAll('a[href$="#open-account"]')];
  const who = () => {
    let c = null;
    try { c = JSON.parse(read('localStorage', 'msh_customer_session')); } catch (e) {}
    const first = String((c && c.token && c.name) || '').trim().split(/\s+/)[0];
    accounts.forEach(a => {
      const s = a.querySelector('span'), text = first || 'Account';
      if (s && s.textContent !== text) s.textContent = text;
      if (index) return; // the home page writes its own label
      const label = first ? 'Account, ' + c.name : null; // write only a change: the label is watched below
      if (a.getAttribute('aria-label') === label) return;
      if (label) a.setAttribute('aria-label', label); else a.removeAttribute('aria-label');
    });
  };
  who();
  addEventListener('storage', who);
  addEventListener('pageshow', who);
  // The home page relabels these links after log in and log out.
  accounts.forEach(a => new MutationObserver(who).observe(a, { attributes: true, attributeFilter: ['aria-label'] }));

  // "Live Now" in the header while an event runs, on pages that already list events (no request of its own).
  const events = el('events'), main = document.querySelector('.msh-head .msh-main');
  if (events && main) {
    const link = document.createElement('a');
    link.className = 'msh-live';
    link.href = '#events';
    link.textContent = 'Live Now';
    link.hidden = true;
    main.append(link);
    const live = () => { link.hidden = !events.querySelector('.event-live'); };
    live();
    new MutationObserver(live).observe(events, { childList: true, subtree: true });
  }

  // Fixed WhatsApp links follow the visitor's market, with the numbers from admin's settings.
  // The number written in the page stays when a setting is empty or cannot be read.
  const FIXED = '918709525218';
  let nums = null;
  try { nums = JSON.parse(read('sessionStorage', 'msh_wa_nums')); } catch (e) {}
  const point = a => {
    if (!nums) return;
    const n = String((shown() === 'AU' && nums.wa_num_au) || nums.wa_num_in || FIXED).replace(/\D/g, '') || FIXED;
    const href = a.getAttribute('href').replace(/wa\.me\/\d+/, 'wa.me/' + n);
    a.dataset.mshWa = '';
    if (a.getAttribute('href') !== href) a.setAttribute('href', href);
  };
  const FIXED_LINKS = `a[href*="wa.me/${FIXED}"], a[data-msh-wa]`;
  const pointAll = () => document.querySelectorAll(FIXED_LINKS).forEach(point);
  // Links drawn later are set as they are used.
  ['pointerdown', 'focusin', 'click'].forEach(t => document.addEventListener(t, e => { const a = e.target.closest && e.target.closest(FIXED_LINKS); if (a) point(a); }, true));
  document.addEventListener('click', e => { if (e.target.closest('#currency-toggle')) setTimeout(pointAll); });
  addEventListener('pageshow', pointAll);
  pointAll();
  [1500, 3000].forEach(ms => setTimeout(pointAll, ms)); // once the page's own country lookup has answered
  if (!nums) {
    const key = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVnbGFubWhoY2Njc3VoYnh5d3VhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQ4Nzc2MDQsImV4cCI6MjA5MDQ1MzYwNH0.0qjzkMVVajqMkx7SM-hhd6J62zVVFduVDbdr6juiNgo'; // the public (anon) key the pages use
    fetch('https://eglanmhhcccsuhbxywua.supabase.co/rest/v1/settings?key=in.(wa_num_in,wa_num_au)&select=key,value', { headers: { apikey: key, Authorization: 'Bearer ' + key } })
      .then(r => r.ok ? r.json() : Promise.reject()).then(rows => {
        nums = {};
        rows.forEach(x => { nums[x.key] = x.value; });
        try { sessionStorage.setItem('msh_wa_nums', JSON.stringify(nums)); } catch (e) {}
        pointAll();
      }).catch(() => {});
  }

  const cur = document.querySelector('#currency-toggle[data-msh]');
  if (!cur) return;
  const label = () => { const au = shown() === 'AU'; cur.textContent = au ? 'AUD' : 'INR'; cur.setAttribute('aria-label', au ? 'Prices in AUD. Switch to INR' : 'Prices in INR. Switch to AUD'); };
  label();
  cur.addEventListener('click', () => { try { localStorage.setItem('msh_currency', shown() === 'AU' ? 'IN' : 'AU'); } catch (e) {} location.reload(); });
  // Weave and product pages look the country up themselves; only the weave list needs it done here.
  setTimeout(label, 1500);
  if (cur.dataset.msh === 'lookup') window.mshCountry.then(label);
})();
