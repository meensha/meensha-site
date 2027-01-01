// Weaves of Fame on the home page: draws the pictures listed in fame-data.js. Nothing to edit here to add or swap one.
(function () {
  const grid = document.getElementById('fame-grid');
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  // Only these licences are ever shown: public domain, CC0, CC BY, CC BY-SA, and the Government of India's GODL-India (Dheeraj, 31 Dec 2026).
  const free = /^(public domain|CC0( 1\.0)?|CC BY(-SA)? \d\.\d|GODL-India)$/i;
  const need = ['id', 'subjectYear', 'imageUrl', 'altText', 'weaveName', 'catalogueUrl', 'photoTitle', 'authorName', 'sourceName', 'sourceUrl', 'licenseName', 'licenseUrl'];
  const cards = (window.MSH_FAME || []).filter(x => {
    const ok = free.test(x.licenseName) && need.every(k => x[k]);
    if (!ok) console.warn('Weaves of Fame: left out, check its licence and fields:', x.id);
    return ok;
  });
  if (!grid || !cards.length) return;
  const out = (url, text) => `<a href="${esc(url)}" target="_blank" rel="noopener nofollow">${esc(text)}</a>`;
  grid.style.setProperty('--fame-cols', Math.min(5, 2 + Math.ceil((cards.length - 1) / 2)));
  grid.innerHTML = cards.map(x => `<figure class="fame-card fame-${esc(x.layoutSize)}" id="fame-${esc(x.id)}">
    <a class="fame-pic" href="${esc(x.catalogueUrl)}">
      <img src="${esc(x.imageUrl)}" alt="${esc(x.altText)}" loading="lazy" decoding="async">
      <svg class="fame-mark" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12c5-6 15-6 20 0c-5 6-15 6-20 0zM8 12h8"/></svg>
      <span class="fame-over"><b>${esc(x.weaveName)}</b><span>${esc(x.designNote)}</span></span>
    </a>
    <figcaption>
      <b>${esc(x.subjectYear)}</b>
      <a class="fame-story" href="${esc(x.catalogueUrl)}">The story of ${esc(x.storyName || x.weaveName)}</a>
      <span>${esc(x.authorRole || 'Photo')}: ${esc(x.authorName)}</span>
      <span>Source: ${out(x.sourceUrl, `“${x.photoTitle}”`)}, ${esc(x.sourceName)}</span>
      <span>Licence: ${out(x.licenseUrl, x.licenseName)}${x.editedNote ? ` (${esc(x.editedNote)}${/BY-SA/i.test(x.licenseName) ? '; this version is under the same licence' : ''})` : ''}</span>
    </figcaption>
  </figure>`).join('');
  document.getElementById('weaves-of-fame').hidden = false;

  // Finger: the first tap shows the weave, the next one follows the link. Mouse and keyboard follow it at once.
  let touch = false;
  const open = card => grid.querySelectorAll('.fame-card').forEach(c => c.classList.toggle('on', c === card));
  document.addEventListener('pointerdown', e => { touch = e.pointerType !== 'mouse'; if (!e.target.closest('.fame-pic')) open(null); }, { passive: true });
  document.addEventListener('keydown', () => { touch = false; });
  grid.addEventListener('click', e => {
    const pic = e.target.closest('.fame-pic'), card = pic?.parentElement;
    if (!pic || !touch || card.classList.contains('on')) return;
    e.preventDefault();
    open(card);
  });
  // The seal beside Home leads here (HASH_OPEN in index.html).
  window.mshFame = () => {
    const box = document.getElementById('weaves-of-fame');
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
      document.body.insertAdjacentHTML('beforeend', '<div class="fame-flash" onanimationend="this.remove()"></div>');
    const go = () => box.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    go();
    // coming from another page, bands above may still be filling in: settle once more, unless the reader has moved on
    const again = setTimeout(go, 1800);
    ['wheel', 'touchstart', 'keydown', 'pointerdown'].forEach(n => addEventListener(n, () => clearTimeout(again), { once: true, passive: true }));
    box.focus({ preventScroll: true });
    box.classList.remove('lit');
    void box.offsetWidth;
    box.classList.add('lit');
  };
})();
