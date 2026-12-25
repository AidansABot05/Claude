/* America at night: every sale barn is a light on one dark map that sits behind the whole site.
   This file runs the pages; map.js draws the map. index.html only has one script tag and one head line for it. */
(function () {
  'use strict';
  const BR = window.BR, root = document.documentElement;
  if (!BR || !BR.VIEWS) return;
  const base = document.currentScript.src.replace(/[^/]*$/, '');
  const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = base + 'night.css'; document.head.appendChild(css);
  root.classList.add('night');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const app = document.getElementById('app'), esc = BR.esc;
  const PLAIN = (p) => /^(owner|staff)/.test(p) || (/^barn-/.test(p) && p !== 'barn-video');
  const KIND = { home: 'us', us: 'us', market: 'state', barns: 'state', barn: 'barn', week: 'week', near: 'near', net: 'haul', compare: 'compare', alerts: 'alerts' };
  const count = {}; BR.ALL_BARNS.forEach((b) => { count[b.state] = (count[b.state] || 0) + 1; });
  const byId = Object.fromEntries(BR.ALL_BARNS.map((b) => [b.id, b]));

  // Lives outside <body> so the "bigger text" setting doesn't stretch it.
  const nm = document.createElement('div'); nm.id = 'nm'; nm.setAttribute('aria-hidden', 'true');
  nm.innerHTML = '<canvas></canvas><div class="nm-under"></div><div class="nm-dim"></div><div class="nm-label"></div>';
  root.appendChild(nm);
  const canvas = nm.querySelector('canvas'), dim = nm.querySelector('.nm-dim'), label = nm.querySelector('.nm-label');

  let map = null, page = '', barnId = null, end = 1, view = null, raf = 0, last = 0, busy = 0, hot = null, leaving = 0, sized = '';
  const head = () => app.querySelector('.page-head, .home-head, .pr-head');

  // The barn page is told which barn to show; remember it for the map.
  const barnView = BR.VIEWS.barn, barnRender = barnView.render;
  barnView.render = (id, ...a) => { barnId = id || null; return barnRender(id, ...a); };

  // ------------------------------------------------------------ layout
  function fit() {
    const k = head(); if (!k || PLAIN(page)) return;
    k.classList.add('nm-title'); if (page === 'home') homeHead(k);
    const y = scrollY, r = k.getBoundingClientRect(), m = app.getBoundingClientRect(), z = app.offsetWidth ? m.width / app.offsetWidth : 1;
    root.style.setProperty('--nm-sheet', Math.round((r.bottom - m.top) / z + 26) + 'px');
    let top = Infinity; for (const c of k.children) { const b = c.getBoundingClientRect(); if (b.height) top = Math.min(top, b.top + y); }
    const hd = document.querySelector('.site-header').getBoundingClientRect(), from = Math.max(0, (hd.top < 1 && y > 0 ? hd.bottom : hd.bottom + y));
    end = Math.max(1, r.bottom + y); root.style.setProperty('--nm-top', Math.round(top) + 'px');
    if (!map) return;
    const w = root.clientWidth, h = innerHeight, narrow = w <= 820;
    // Where the subject should sit: above the words on a phone, beside them on a computer.
    const bottom = Math.min(h, end + 26), x = narrow ? 0 : Math.round(w * (page === 'home' ? .33 : .42));
    const box = narrow ? { x: 0, y: from, w, h: Math.max(110, top - from) } : { x, y: from, w: w - x, h: Math.max(160, bottom - from) };
    const key = [w, h, box.x, box.y, box.w, box.h].map(Math.round).join();
    if (key !== sized) { sized = key; map.size(w, h, box); if (calm.matches || !raf) still(); }
  }
  const still = () => { if (map) { map.frame(calm.matches ? 12 : performance.now() / 1000, 0, clamp(scrollY / end)); pin(); } };
  const ro = new ResizeObserver(fit);
  const watch = () => { ro.disconnect(); const k = head(); if (k) ro.observe(k); ro.observe(app); ro.observe(root); };
  // Filters and animal buttons redraw a page in place; put the look back on the new heading.
  new MutationObserver(() => { if (page && !PLAIN(page)) { watch(); fit(); wake(); } }).observe(app, { childList: true });
  css.addEventListener('load', fit); addEventListener('resize', () => { fit(); wake(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);

  function homeHead(k) {
    if (k.dataset.nm) return; k.dataset.nm = '1';
    const h1 = k.querySelector('h1'), p = k.querySelector('p'), go = k.querySelector('.continue');
    h1.textContent = 'Every light is a sale barn.'; if (p) p.textContent = 'Tap a state to see what they\'re bringing.';
    const row = document.createElement('div'); row.className = 'nm-pick';
    const codes = Object.keys(BR.STATES).filter((c) => count[c]).sort((a, b) => BR.STATES[a].name.localeCompare(BR.STATES[b].name));
    row.innerHTML = `<select id="nm-state" aria-label="Pick your state"><option value="">Pick your state</option>${codes.map((c) => `<option value="${c}">${esc(BR.STATES[c].name)} (${count[c]})</option>`).join('')}</select>`;
    row.firstChild.addEventListener('change', (e) => { if (e.target.value) open(e.target.value); });
    if (go) row.append(go); k.append(row);
  }

  // ------------------------------------------------------------ pages
  function route(pg) {
    page = pg; leaving = 0; hot = null; label.className = 'nm-label'; root.classList.remove('nm-hot');
    const off = PLAIN(pg) || !head();
    root.classList.toggle('nm-plain', off); root.classList.toggle('nm-page', !off); root.classList.toggle('nm-home', !off && pg === 'home');
    if (off) { ro.disconnect(); cancelAnimationFrame(raf); raf = 0; return; }
    watch(); fit(); show(false);
  }
  function show(first) {
    const code = BR.ST && BR.ST.code, b = page === 'barn' && byId[barnId];
    view = { k: b || page !== 'barn' ? KIND[page] || 'quiet' : 'state', state: b ? b.state : code, barn: b ? b.id : null };
    if (b) label.innerHTML = `<b style="margin:0">${esc(b.town)}, ${esc(b.state)}</b>`;
    if (!map) return;
    map.hover(null); map.go(view, first || calm.matches); busy = performance.now() + 2600;
    if (calm.matches) still(); else wake();
  }
  document.addEventListener('br:route', (e) => route(e.detail));

  // ------------------------------------------------------------ drawing
  function wake() { if (map && !raf && !calm.matches && !document.hidden && root.classList.contains('nm-page') && scrollY < end) { last = 0; raf = requestAnimationFrame(tick); } }
  function tick(now) {
    raf = 0; if (!map || document.hidden || !root.classList.contains('nm-page') || scrollY >= end) return; // the last picture stays up, dimmed, in the margins
    raf = requestAnimationFrame(tick);
    if (last && now - last < (now < busy || hot ? 14 : 30)) return; // full speed only while flying
    const dt = Math.min(.05, last ? (now - last) / 1000 : .016); last = now;
    map.frame(now / 1000, dt, clamp(scrollY / end)); pin();
  }
  const shade = () => { const s = clamp(scrollY / end); dim.style.opacity = (s * .72).toFixed(3); nm.style.setProperty('--nm-text', (1 - s * .5).toFixed(3)); };
  addEventListener('scroll', () => { shade(); if (calm.matches) return pin(); wake(); }, { passive: true });
  document.addEventListener('visibilitychange', wake);

  const place = (x, y) => { const w = label.offsetWidth, h = label.offsetHeight; label.style.transform = `translate(${Math.round(clamp(x, 8, Math.max(8, root.clientWidth - w - 8)))}px, ${Math.round(clamp(y, 70, Math.max(70, innerHeight - h - 8)))}px)`; };
  // A barn's page: its town, next to its light, once the camera is nearly there.
  function pin() {
    if (page !== 'barn' || !view || !view.barn) return;
    const b = byId[view.barn], p = map.project(b.lat, b.lng), ok = p && p.on && scrollY < end * .45 && (calm.matches || performance.now() > busy - 900);
    label.classList.toggle('on', !!ok); if (ok) place(p.x + 26, p.y - label.offsetHeight / 2);
  }

  // ------------------------------------------------------------ picking a state on Home
  // Only bare map counts: headings, links, buttons, the sheet and everything on it keep their own clicks.
  const bare = (e) => page === 'home' && map && !leaving && e.clientY + scrollY < end && (e.target === app || e.target === document.body || e.target === root || (e.target.classList && e.target.classList.contains('nm-title')));
  function light(code, x, y) {
    if (code !== hot) { hot = code; map.hover(code); root.classList.toggle('nm-hot', !!code); if (code) label.innerHTML = `<b>${esc(BR.STATES[code].name)}</b>${count[code]} sale barn${count[code] === 1 ? '' : 's'}`; if (calm.matches) still(); }
    label.classList.toggle('on', !!code); if (code) place(x + 16, y - label.offsetHeight - 12);
  }
  const hit = (e) => { const s = map.pick(e.clientX, e.clientY); return s && count[s.state] ? s.state : null; };
  let moved = 0;
  document.addEventListener('pointermove', (e) => { if (e.pointerType === 'touch' || leaving || page !== 'home' || !map) return; if (e.timeStamp - moved < 40) return; moved = e.timeStamp; light(bare(e) ? hit(e) : null, e.clientX, e.clientY); }, { passive: true });
  document.addEventListener('click', (e) => { if (!bare(e)) return; const c = hit(e); if (!c) return light(null); light(c, e.clientX, e.clientY); open(c); });
  function open(code) {
    if (leaving) return;
    const done = () => { if (leaving !== id) return; BR.useState(code); BR.go('#/market'); }; const id = leaving = performance.now() || 1;
    if (!map || calm.matches) return done();
    map.go({ k: 'state', state: code, barn: null }, false); busy = performance.now() + 2600; wake(); setTimeout(done, 1150);
  }

  // ------------------------------------------------------------ load the map once
  function load(src) { return new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); }
  const off = () => { map = null; cancelAnimationFrame(raf); raf = 0; label.className = 'nm-label'; root.classList.add('nm-off'); fit(); };
  function begin() {
    if (navigator.connection && navigator.connection.saveData) return off();
    (window.THREE ? Promise.resolve() : load(base + 'three.min.js')).then(() => window.NightMap ? 0 : load(base + 'map.js')).then(() => {
      const states = window.topojson.feature(window.US_STATES_TOPO, window.US_STATES_TOPO.objects.states).features;
      map = window.NightMap.create(window.THREE, canvas, { barns: BR.ALL_BARNS, states, small: innerWidth < 760, lost: off });
      sized = ''; fit(); if (page && !PLAIN(page)) show(true); nm.classList.add('ready');
      window.__night = { map, view: () => view, still: (s) => { cancelAnimationFrame(raf); raf = 0; busy = 0; map.go(view, true); map.frame(s || 12, .016, 0); pin(); } }; // for tests
    }).catch(off);
  }
  begin();
})();
