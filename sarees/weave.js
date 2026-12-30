// Live product grid for the static /sarees/<slug>/ pages. Same data and
// same substring match as the homepage's ?shop=<term> (matchSearch in
// index.html), so a weave page lists exactly what ?shop= would.
// A link to a part of the folded story (…/#making) opens the fold first.
(function open() {
  const el = location.hash && document.getElementById(location.hash.slice(1)), fold = el && el.closest('details');
  if (fold) { fold.open = true; el.scrollIntoView(); }
  if (!open.on) { open.on = true; addEventListener('hashchange', open); }
})();
(async function () {
  const SB = 'https://eglanmhhcccsuhbxywua.supabase.co';
  const SK = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVnbGFubWhoY2Njc3VoYnh5d3VhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQ4Nzc2MDQsImV4cCI6MjA5MDQ1MzYwNH0.0qjzkMVVajqMkx7SM-hhd6J62zVVFduVDbdr6juiNgo';
  // Minimal internal visitor counter — same as index.html/about.html, write-only, reported in the daily digest.
  fetch(`${SB}/rest/v1/page_views`, { method: 'POST', headers: { 'apikey': SK, 'Authorization': 'Bearer ' + SK, 'Content-Type': 'application/json', 'Prefer': 'return=minimal' }, body: JSON.stringify({ page: 'sarees' }) }).catch(() => {});
  const g = document.getElementById('wv-grid');
  if (!g) return;
  const term = (g.dataset.term || '').toLowerCase();
  const get = t => fetch(`${SB}/rest/v1/${t}`, { headers: { apikey: SK, Authorization: 'Bearer ' + SK } }).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
  // Country lookup: capped at 1.2 s so a slow service never holds up prices, cached for the session.
  const lookupCountry = () => Promise.race([window.mshCountry, new Promise(done => setTimeout(done, 1200))]); // asked once, in shop-nav.js
  // Same currency as index.html: the shopper's choice, else detected from country.
  let chosen = null;
  try { chosen = localStorage.getItem('msh_currency'); } catch (e) {}
  const country = chosen ? null : lookupCountry();
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  try {
    const [skus, units, st] = await Promise.all([
      get('public_skus?select=id,sku_code,name,display_material,display_variant,pattern,photos,sale_price,mrp,sale_price_aud,india_available,au_available&order=sku_code'),
      get('public_units?select=sku_id,status&status=eq.available'),
      get('settings?key=in.(wa_num_in,wa_num_au)&select=key,value').catch(() => []),
    ]);
    const au = chosen ? chosen === 'AU' : await country === 'AU';
    skus.forEach(it => { if (it.display_material === '-') it.display_material = ''; });
    const avail = {};
    units.forEach(u => { avail[u.sku_id] = (avail[u.sku_id] || 0) + 1; });
    const items = skus.filter(it => avail[it.id] > 0 &&
      [it.name, it.display_variant, it.display_material, it.pattern].join(' ').toLowerCase().includes(term) &&
      (au ? it.au_available : it.india_available));
    if (!items.length) {
      g.innerHTML = '<p class="wv-empty">Nothing in stock right now. <a href="https://wa.me/918709525218">Message us on WhatsApp</a> and we\'ll source one for you.</p>';
      return;
    }
    const wa = {}; st.forEach(x => wa[x.key] = x.value);
    const waNum = ((au ? wa.wa_num_au : wa.wa_num_in) || '918709525218').replace(/\D/g, '');
    g.innerHTML = items.map((it, i) => {
      const nm = it.name + (it.display_variant && it.display_variant !== '-' ? ' (' + it.display_variant + ')' : '');
      const alt = nm + (it.display_material ? ' – ' + it.display_material : '');
      const n = Number((au ? it.sale_price_aud : it.sale_price) || 0);
      const price = !n ? 'Price on request' : au ? 'A$' + n.toLocaleString('en-AU') : '₹' + n.toLocaleString('en-IN');
      const ph = (it.photos || [])[0];
      const mrp = !au && n && Number(it.mrp) > n ? `<s class="wv-mrp">₹${Number(it.mrp).toLocaleString('en-IN')}</s>` : '';
      // bag.js adds in place; the ?buy= address still works without it.
      const btn = !n ? `<a class="wv-btn" href="https://wa.me/${waNum}?text=${encodeURIComponent('Hi Meensha! Interested in: ' + nm + ' — ' + it.sku_code + '\nCould you share details?')}" target="_blank" rel="noopener">Ask on WhatsApp</a>`
        : `<a class="wv-btn" href="../../?buy=${encodeURIComponent(it.id)}" rel="nofollow">Add to Cart</a>`;
      const img = ph ? `<img src="${esc(window.mshThumb(ph, 400))}" data-full="${esc(ph)}" alt="${esc(alt)}" width="400" height="533"${i < 2 ? ' fetchpriority="high"' : ' loading="lazy"'} decoding="async" onerror="this.onerror=null;this.src=this.dataset.full">` : '<span>Photo coming soon</span>';
      return `<div class="wv-item"><a href="../../${window.mshItem(it.id)}">
        <div class="wv-img">${img}</div>
        <div class="wv-nm">${esc(nm)}</div><div class="wv-fab">${esc(it.display_material || '')}</div><div class="wv-pr">${price}${mrp}</div></a>${btn}</div>`;
    }).join('');
    window.mshMarkBag();
  } catch (e) {
    if (g.querySelector('.wv-item')) return; // keep the pieces already in the page
    g.innerHTML = '<p class="wv-empty">Couldn\'t load pieces right now. <button class="pd-btn" onclick="location.reload()">Retry</button></p>';
  }
})();
