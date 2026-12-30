// Sarees-only search, shared by every shop page. shop-nav.js loads it on first use; open with mshSearch('words').
// Reads the public stock list, matches only the items' own words (name, variant, material, pattern).
(function () {
  const src = document.currentScript.getAttribute('src'), root = src.slice(0, -'shop-search.js'.length) || './';
  const SB = 'https://eglanmhhcccsuhbxywua.supabase.co';
  const SK = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImVnbGFubWhoY2Njc3VoYnh5d3VhIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQ4Nzc2MDQsImV4cCI6MjA5MDQ1MzYwNH0.0qjzkMVVajqMkx7SM-hhd6J62zVVFduVDbdr6juiNgo';
  const ALSO = { bandhej: 'bandhani', bandhini: 'bandhani', ajrak: 'ajrakh', mithila: 'madhubani', tussore: 'tussar', tasar: 'tussar', violet: 'purple', sari: 'saree', saris: 'saree', sarees: 'saree' };
  const FABRICS = ['Cotton', 'Silk', 'Modal', 'Tussar', 'Linen', 'Viscose', 'Chinnon', 'Georgette', 'Chiffon'];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const words = s => String(s).toLowerCase().match(/[\p{L}\p{M}]+/gu) || [];
  const get = t => fetch(`${SB}/rest/v1/${t}`, { headers: { apikey: SK, Authorization: 'Bearer ' + SK } }).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
  // One wrong, missing, extra or swapped letter is forgiven in words of 5+ letters.
  const near = (a, b) => {
    if (a.length < 5 || Math.abs(a.length - b.length) > 1) return false;
    let i = 0;
    while (i < a.length && a[i] === b[i]) i++;
    const x = a.slice(i), y = b.slice(i);
    return x.slice(1) === y.slice(1) || x.slice(1) === y || x === y.slice(1) || (x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2));
  };
  const load = (file, ready) => ready() ? Promise.resolve() : new Promise(done => {
    const s = document.createElement('script'); s.src = root + file; s.onload = s.onerror = done; document.head.appendChild(s);
  });
  const sheet = (href, has) => {
    if (document.querySelector(has)) return;
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; document.head.appendChild(l);
  };
  sheet(root + 'tokens.css', 'link[href$="tokens.css"]');
  sheet('https://fonts.googleapis.com/css2?family=Anek+Latin:wght@400;600&family=Tiro+Devanagari+Hindi&display=swap', 'link[href*="Anek+Latin"]');
  const css = document.createElement('style');
  css.textContent = `
.msh-find{box-sizing:border-box;margin:auto;padding:0;border:0;width:min(1080px,100%);max-width:100%;height:min(760px,100%);max-height:100%;background:var(--msh-paper,#fff);color:var(--msh-ink,#1a1208);font:400 17px/1.4 var(--msh-font,system-ui,sans-serif);text-align:left}
.msh-find[open]{display:flex;flex-direction:column;animation:msh-findin var(--msh-fast,160ms) var(--msh-ease,ease)}
.msh-find::backdrop{background:rgba(0,0,0,.6)}
@keyframes msh-findin{from{opacity:0;transform:translateY(-12px)}}
.msh-find *{box-sizing:border-box;margin:0;padding:0}
.msh-find form{display:flex;gap:8px;padding:16px 16px 12px}
.msh-find input{flex:1;min-width:0;height:52px;padding:0 16px;border:2px solid var(--msh-ink,#1a1208);border-radius:var(--msh-r,14px);font:400 18px var(--msh-font,system-ui,sans-serif);background:var(--msh-paper,#fffdf8);color:inherit}
.msh-find form .msh-btn{padding:0 16px}
.msh-find .msh-chips{display:flex;gap:8px;overflow-x:auto;flex:none;padding:3px 16px 12px;border-bottom:1px solid var(--msh-line,#e0d5c0)}
.msh-find .msh-chips button{flex:none;min-height:48px;padding:0 16px;border:1px solid var(--msh-line,#e0d5c0);border-radius:var(--msh-r,14px);background:var(--msh-paper,#fffdf8);color:inherit;font:inherit;white-space:nowrap;cursor:pointer}
.msh-find .msh-chips button[aria-pressed=true]{background:var(--msh-home,#2a1f0e);color:var(--msh-home-t,#f7f3ec);border-color:var(--msh-home,#2a1f0e)}
.msh-find .msh-said{padding:12px 16px;font-size:14px;color:var(--msh-ink-2,#665a45)}
.msh-find .msh-hits{flex:1;min-height:0;overflow:auto;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));grid-auto-rows:max-content;gap:20px 16px;align-content:start;padding:3px 16px 24px}
.msh-find .msh-hits a{display:block;color:inherit;text-decoration:none;font-size:16px}
.msh-find .msh-hits img,.msh-find .msh-hits i{display:block;width:100%;height:auto;aspect-ratio:3/4;object-fit:cover;background:#efe6d6}
.msh-find .msh-hits b{display:block;margin-top:8px;font:400 17px/1.3 var(--msh-font-name,Georgia,serif);overflow-wrap:anywhere}
.msh-find .msh-none{grid-column:1/-1;padding:16px 0}
.msh-find .msh-none p{margin-bottom:16px}
.msh-find .msh-hits a.msh-btn{display:inline-flex;font-size:17px;color:var(--msh-home-t,#f7f3ec)}
.msh-find .msh-hits a.msh-btn.line{color:inherit}
@media (max-width:900px){.msh-find{height:100%}.msh-find .msh-hits{grid-template-columns:repeat(2,minmax(0,1fr));gap:16px 12px}}`;
  document.head.appendChild(css);

  const box = document.createElement('dialog');
  box.className = 'msh-find';
  box.setAttribute('aria-label', 'Search sarees');
  box.innerHTML = `<form role="search"><input type="search" enterkeyhint="search" autocomplete="off" placeholder="Try Cotton or Madhubani" aria-label="Search sarees by name, weave or fabric"><button type="button" class="msh-btn line">Close</button></form>
<div class="msh-chips" role="group" aria-label="Weaves and fabrics"></div><p class="msh-said" role="status"></p><div class="msh-hits"></div>`;
  document.body.appendChild(box);
  const q = box.querySelector('input'), chips = box.querySelector('.msh-chips'), said = box.querySelector('.msh-said'), hits = box.querySelector('.msh-hits');

  let items = null, dupattas = false, pending = null, au = false, waNum = '918709525218';

  // Same currency rule as the rest of the shop: the shopper's choice, else the country (1.2 s cap, kept for the session).
  async function shopperAu() {
    let chosen = null;
    try { chosen = localStorage.getItem('msh_currency'); } catch (e) {}
    if (chosen) return chosen === 'AU';
    const c = await Promise.race([(async () => {
      try { const s = sessionStorage.getItem('msh_geo'); if (s) return s; } catch (e) {}
      const got = (await (await fetch('https://ipapi.co/json/')).json()).country_code;
      try { if (got) sessionStorage.setItem('msh_geo', got); } catch (e) {}
      return got;
    })(), new Promise(done => setTimeout(done, 1200))]).catch(() => null);
    return c === 'AU';
  }

  async function read() {
    const [skus, units, st, isAu] = await Promise.all([
      get('public_skus?select=id,sku_code,name,display_material,display_variant,pattern,photos,sale_price,sale_price_aud,india_available,au_available&order=sku_code'),
      get('public_units?select=sku_id&status=eq.available'),
      get('settings?key=in.(wa_num_in,wa_num_au)&select=key,value').catch(() => []),
      shopperAu(),
      load('saree/pages.js', () => window.mshItem),
    ]);
    au = isAu;
    const wa = {};
    st.forEach(x => { wa[x.key] = x.value; });
    waNum = ((au ? wa.wa_num_au : wa.wa_num_in) || waNum).replace(/\D/g, '');
    const free = new Set(units.map(u => u.sku_id));
    const clean = v => v && v !== '-' ? v : '';
    const here = skus.filter(it => free.has(it.id) && (au ? it.au_available : it.india_available));
    // sarees only: dupattas stay out, with one line that leads to them in the shop
    const isDupatta = it => /dupatta/i.test(it.name + ' ' + it.display_variant) || /-DPT/i.test(it.sku_code);
    dupattas = here.some(isDupatta);
    return here.filter(it => !isDupatta(it))
      .map(it => {
        const variant = clean(it.display_variant);
        return {
          id: it.id,
          name: it.name + (variant ? ` (${variant})` : ''),
          photo: (it.photos || [])[0],
          price: Number((au ? it.sale_price_aud : it.sale_price) || 0),
          words: words([it.name, variant, clean(it.display_material), clean(it.pattern), 'saree'].join(' ')),
        };
      });
  }

  function find(text) {
    const want = words(text).map(w => Object.prototype.hasOwnProperty.call(ALSO, w) ? ALSO[w] : w);
    // Text with no letters at all (digits, symbols) matches nothing rather than everything.
    if (!want.length && text.trim()) return [];
    const run = f => items.filter(it => want.every(w => it.words.some(x => f(w, x))));
    const exact = run((w, x) => x.startsWith(w));
    return exact.length ? exact : run((w, x) => x.startsWith(w) || near(w, x));
  }

  const price = n => !n ? 'Price on request' : au ? 'A$' + n.toLocaleString('en-AU') : '₹' + n.toLocaleString('en-IN');
  const address = id => root + (window.mshItem ? window.mshItem(id) : 'product.html?id=' + encodeURIComponent(id));

  function draw() {
    if (!items) return;
    const typed = q.value.trim(), found = find(typed);
    said.textContent = typed ? `${found.length} ${found.length === 1 ? 'saree' : 'sarees'} found` : `All ${found.length} sarees`;
    chips.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.textContent.toLowerCase() === typed.toLowerCase()));
    hits.innerHTML = found.map(it => `<a href="${esc(address(it.id))}">${it.photo ? `<img src="${esc(window.mshThumb(it.photo, 400))}" data-full="${esc(it.photo)}" alt="" width="3" height="4" loading="lazy" decoding="async">` : '<i></i>'}<b>${esc(it.name)}</b><span>${price(it.price)}</span></a>`).join('');
    if (!found.length) {
      hits.innerHTML = `<div class="msh-none"><p>${typed ? `No saree here matches "${esc(typed)}".` : 'No sarees are in stock just now.'} Ask us, we may be able to help.</p><a class="msh-btn ink" target="_blank" rel="noopener" href="https://wa.me/${waNum}?text=${encodeURIComponent(typed ? 'Namaste Meensha, do you have this saree: ' + typed + '?' : 'Namaste Meensha, which sarees do you have?')}">Ask on WhatsApp</a></div>`;
    }
    if (dupattas && /dupatta|stole/i.test(typed)) hits.insertAdjacentHTML('afterbegin', `<p class="msh-none"><a class="msh-btn ink" href="${root}?shop=dupatta">See dupattas</a></p>`);
    // A missing small copy falls back to the photo itself.
    hits.querySelectorAll('img').forEach(img => img.addEventListener('error', () => { img.src = img.dataset.full; }, { once: true }));
    hits.scrollTop = 0;
  }

  function fill() {
    const weaves = Object.values(window.MSH_WEAVES || {}).map(([, plural]) => plural.replace(/ Sarees$/, ''));
    const labels = [...new Set([...weaves, ...FABRICS])].filter(l => items.some(it => words(l).every(w => it.words.includes(w))));
    chips.innerHTML = labels.map(l => `<button type="button" aria-pressed="false">${l}</button>`).join('');
    draw();
  }

  function start() {
    if (items || pending) return;
    said.textContent = 'Loading sarees…';
    hits.innerHTML = '';
    pending = read().then(list => { items = list; fill(); }, () => {
      said.textContent = "Couldn't load sarees just now.";
      hits.innerHTML = `<div class="msh-none"><button type="button" class="msh-btn ink" data-retry>Try again</button> <a class="msh-btn line" target="_blank" rel="noopener" href="https://wa.me/${waNum}">Ask on WhatsApp</a></div>`;
    }).finally(() => { pending = null; });
  }

  window.mshSearch = (text = '') => {
    q.value = text;
    // Pages that switch currency without reloading (home, about): read the prices again.
    let chosen = null;
    try { chosen = localStorage.getItem('msh_currency'); } catch (e) {}
    if (items && chosen && (chosen === 'AU') !== au) { items = null; chips.innerHTML = ''; }
    if (!box.open) box.showModal();
    q.focus();
    if (items) draw(); else start();
  };
  q.addEventListener('input', draw);
  q.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); box.close(); } });
  box.querySelector('form').addEventListener('submit', e => { e.preventDefault(); q.blur(); });
  box.addEventListener('close', () => { if (location.hash === '#open-search') history.replaceState(history.state, '', location.pathname + location.search); });
  box.addEventListener('click', e => {
    if (e.target === box) return box.close();
    const b = e.target.closest('button');
    if (!b) return;
    if (b.hasAttribute('data-retry')) return start();
    if (b.closest('.msh-chips')) { q.value = b.getAttribute('aria-pressed') === 'true' ? '' : b.textContent; draw(); return; }
    box.close();
  });
  // Coming back with the browser's Back button should not leave the dialog open over the page.
  addEventListener('pagehide', () => box.close());
})();
