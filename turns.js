// One card at a time: turns to the next every 7 seconds while in view, waits for a pointer or the keyboard, and can be paused.
window.mshTurns = rail => {
  const cards = [...rail.children], calm = matchMedia('(prefers-reduced-motion: reduce)'), mouse = matchMedia('(hover: hover)');
  const bar = document.createElement('div');
  bar.className = 'msh-turns';
  bar.innerHTML = '<button type="button" aria-label="Earlier">‹</button><span></span><button type="button" aria-label="Later">›</button><button type="button"></button>';
  rail.after(bar);
  const [back, pos, on, play] = bar.children;
  let running = !calm.matches, seen = false, timer;
  const at = () => Math.round(rail.scrollLeft / (cards[1].offsetLeft - cards[0].offsetLeft));
  const go = i => rail.scrollTo({ left: cards[(i + cards.length) % cards.length].offsetLeft - cards[0].offsetLeft, behavior: calm.matches ? 'instant' : 'smooth' });
  const wait = () => {
    clearTimeout(timer);
    if (running && seen) timer = setTimeout(() => { if (mouse.matches && rail.matches(':hover') || rail.parentElement.querySelector(':focus-visible')) wait(); else go(at() + 1); }, 7000);
  };
  const show = () => {
    pos.textContent = `${at() + 1} of ${cards.length}`;
    play.textContent = running ? 'Pause' : 'Play';
    const img = seen && cards[(at() + 1) % cards.length].querySelector('img'); // the next picture is ready before it is needed
    if (img) { img.loading = 'eager'; if (img.dataset.later && !img.getAttribute('src')) img.src = img.dataset.later; }
  };
  back.onclick = () => go(at() - 1);
  on.onclick = () => go(at() + 1);
  play.onclick = () => { running = !running; show(); wait(); };
  rail.addEventListener('scroll', () => { show(); wait(); }, { passive: true });
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; show(); wait(); }, { threshold: .5 }).observe(rail);
  show();
};
