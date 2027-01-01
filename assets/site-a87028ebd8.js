'use strict';
(() => {
  const one = q => document.querySelector(q);
  const all = q => Array.from(document.querySelectorAll(q));
  const page = document.body.dataset.page;
  const locale = document.documentElement.lang;
  const languages = all('.langs a');
  // Keep old support.html#ja and privacy.html#en links working.
  function legacyLanguage() {
    const slug = location.hash.slice(1);
    if (page === 'home' && slug === 'demo') location.replace('#features');
    const dest = languages.find(a => a.lang === slug);
    if (dest && locale !== slug) return location.replace(dest.href.split('#')[0]);
    const section = document.getElementById(slug);
    const keep = section && section.closest('main') && (section.matches('details, h2') || slug === 'features');
    if (keep && section.matches('details')) section.open = true;
    languages.forEach(link => { link.hash = keep ? slug : ''; });
  }
  legacyLanguage();
  addEventListener('hashchange', legacyLanguage);
  const menu = one('#menu'), nav = one('#primary'), langs = one('.langs');
  function openNav(open) {
    nav.classList.toggle('open', open);
    menu.setAttribute('aria-expanded', String(open));
  }
  menu.addEventListener('click', () => openNav(!nav.classList.contains('open')));
  document.addEventListener('click', e => {
    if (!langs.contains(e.target)) langs.open = false;
    if (!menu.contains(e.target)) openNav(false);
  });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (langs.open) { langs.open = false; langs.querySelector('summary').focus(); }
    if (nav.classList.contains('open')) { openNav(false); menu.focus(); }
  });

  if (page === 'privacy') {
    const date = one('time[datetime]');
    if (date) date.textContent = new Intl.DateTimeFormat(locale, {
      dateStyle:'long', timeZone:'UTC'
    }).format(new Date(date.dateTime + 'T00:00:00Z'));
  }
  if (page === 'cameras') {
    const query = one('#search'), filter = one('#brand'), total = one('#total');
    const simplify = s => s.normalize('NFKC').toLowerCase().replace(/α/g,'a').replace(/[\s_.·-]+/g,'');
    const groups = all('.brand-list').map(el => {
      const brand = el.dataset.brand, prefixes = ['', brand, ...el.dataset.alias.split(' ')];
      return {el, brand, entries:Array.from(el.querySelectorAll('li'), li => {
        const model = li.textContent;
        const aliases = [model, model.replace(/MARK /gi,''), model.replace(/ III/g,'3').replace(/ II/g,'2').replace(/ IV/g,'4')];
        return [li,aliases.flatMap(a => prefixes.map(prefix => simplify(prefix+a)))];
      })};
    });
    const update = () => {
      let count = 0;
      const keywords = query.value.trim().toLowerCase().split(/\s+/).map(simplify);
      groups.forEach(({el,brand,entries})=>{
        let found=0;
        for (const [li,keys] of entries) {
          li.hidden = Boolean(filter.value && filter.value !== brand) ||
            !keywords.every(w => keys.some(k=>k.includes(w)));
          if (!li.hidden) found++;
        }
        el.hidden = !found;
        el.querySelector('small').textContent = found;
        count+=found;
      });
      one('#empty').hidden = count>0;
      total.textContent = count+' / '+all('.brand-list li').length;
    };
    query.addEventListener('input',update);
    filter.addEventListener('change',update);
    update();
  }

  if (page !== 'home') return;
  function browse(target, turn) {
    target.addEventListener('keydown', e => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      turn(e.key === 'ArrowLeft' ? -1 : 1);
    });
    let start;
    target.addEventListener('pointerdown', e => {
      if (!e.isPrimary || e.target.closest('button')) return;
      start = [e.clientX, e.clientY, e.pointerId];
      target.setPointerCapture(e.pointerId);
    });
    target.addEventListener('pointercancel', () => { start = null; });
    target.addEventListener('pointerup', e => {
      if (!start || e.pointerId !== start[2]) return;
      const dx = e.clientX - start[0], dy = e.clientY - start[1];
      if (Math.abs(dx) > Math.max(32, Math.abs(dy))) turn(dx < 0 ? 1 : -1);
      start = null;
    });
  }

  const categories = all('[data-filter]'), cards = all('.feature');
  const track = one('#feature-grid'), controls = one('.feature-controls');
  const [back, forward] = all('[data-page-step]');
  let visible = cards;
  const output = controls.querySelector('output');
  function syncControls() {
    const max = track.scrollWidth - track.clientWidth;
    controls.hidden = max <= 1;
    back.disabled = track.scrollLeft <= 1;
    forward.disabled = track.scrollLeft >= max - 1;
    const inView = visible.filter(card => {
      const rect = card.getBoundingClientRect();
      return rect.left >= -1 && rect.right <= track.clientWidth + 1;
    });
    if (!inView.length) return;
    const first = visible.indexOf(inView[0]) + 1;
    const range = inView.length === 1 ? first : first + '–' + (first + inView.length - 1);
    const label = range + ' / ' + visible.length;
    if (output.textContent !== label) output.textContent = label;
  }
  function move(left) {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    track.scrollTo({left, behavior: reduced ? 'instant' : 'smooth'});
  }
  // One card per step. The last stop aligns the trailing edge with the page margin.
  function step(direction) {
    const stride = visible[0].offsetWidth + parseFloat(getComputedStyle(track).columnGap);
    const x = track.scrollLeft;
    const index = direction > 0 ? Math.floor((x+1)/stride)+1 : Math.ceil((x-1)/stride)-1;
    move(index * stride);
  }
  for (const button of [back, forward]) {
    button.addEventListener('click', () => step(Number(button.dataset.pageStep)));
  }
  track.addEventListener('keydown', e => {
    if (!['ArrowLeft','ArrowRight','Home','End'].includes(e.key) || e.altKey || e.metaKey || e.ctrlKey) return;
    e.preventDefault();
    const selected = visible.indexOf(e.target.closest('.feature'));
    if (selected < 0) {
      if (e.key === 'Home' || e.key === 'End') return move(e.key === 'Home' ? 0 : track.scrollWidth);
      return step(e.key === 'ArrowLeft' ? -1 : 1);
    }
    const last = visible.length - 1;
    const index = Math.max(0, Math.min(last, {ArrowLeft:selected-1, ArrowRight:selected+1, Home:0, End:last}[e.key]));
    const card = visible[index];
    card.querySelector('.shot').focus({preventScroll:true});
    const rect = card.getBoundingClientRect();
    if (rect.left < 0 || rect.right > track.clientWidth) move(card.offsetLeft - visible[0].offsetLeft);
  });
  track.addEventListener('scroll', syncControls, {passive:true});
  new ResizeObserver(syncControls).observe(track);
  categories.forEach(filter => filter.addEventListener('click', () => {
    const group = filter.dataset.filter;
    categories.forEach(b => b.setAttribute('aria-pressed', String(b === filter)));
    cards.forEach(card => { card.hidden = group !== 'everything' && card.dataset.group !== group; });
    visible = cards.filter(card => !card.hidden);
    track.scrollTo({left:0, behavior:'instant'});
    syncControls();
  }));
  one('.categories').hidden = false;

  const viewer = one('#lightbox'), full = viewer.querySelector('img');
  let items = [], current = 0;
  function turnPage(step) {
    current = (current + step + items.length) % items.length;
    const image = items[current].querySelector('img');
    full.src = image.src;
    full.alt = image.alt;
    viewer.querySelector('output').textContent = image.alt + '  ·  ' + (current + 1) + ' / ' + items.length;
  }
  all('.shot').forEach(button => button.addEventListener('click', () => {
    items = all('.feature:not([hidden]) .shot');
    current = items.indexOf(button);
    turnPage(0);
    viewer.showModal();
  }));
  browse(one('.viewer'), turnPage);
  all('[data-turn]').forEach(b => b.onclick = () => turnPage(Number(b.dataset.turn)));
  one('.dismiss').onclick = () => viewer.close();
  viewer.addEventListener('click', e => { if (e.target === viewer) viewer.close(); });

  const photos = all('.print'), dots = all('[data-slide]');
  // Keep the local shooting clock independent of the visitor's time zone.
  const shortDate = new Intl.DateTimeFormat(locale, {year:'numeric',month:'2-digit',day:'2-digit',timeZone:'UTC'});
  const samples = [
    ['2024-06-15T12:42','Santa Cruz','Fujifilm X100VI'],
    ['2025-09-24T18:30','Cappadocia','Canon EOS R5'],
    ['2025-02-08T20:16','Zermatt','Ricoh GR IIIx']
  ];
  let active=0;
  function show(index) {
    active=(index+photos.length)%photos.length;
    document.body.dataset.scene=active;
    photos.forEach((pic,i)=>{
      pic.className='print pos'+((i-active+photos.length)%photos.length);
      pic.setAttribute('aria-hidden',String(i!==active));
      dots[i].setAttribute('aria-pressed',String(i===active));
    });
    const [time, place, model] = samples[active];
    const stamp = shortDate.format(new Date(time+'Z')) + ' · ' + time.slice(-5);
    one('#when').textContent = stamp;
    one('#where').textContent = place;
    one('#camera').textContent = model;
    one('#announce').textContent = [photos[active].alt, stamp, place, model].join(', ');
  }
  all('[data-step]').forEach(b=>b.onclick=()=>show(active+Number(b.dataset.step)));
  dots.forEach((dot,i)=>dot.onclick=()=>show(i));
  browse(one('.gallery'), step => show(active + step));
  show(0);
})();
