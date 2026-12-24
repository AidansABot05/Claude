/* Cinematic opening for the Home page (experiment).
   Scroll, or press Play: drive a gravel road at sunrise, the barn doors open, and this week's real prices are on the sale board.
   Self-contained: index.html only has one script tag for it. People who ask their device for less motion get the plain Home page. */
(function () {
  'use strict';
  const BR = window.BR;
  if (!BR || !BR.VIEWS || !BR.VIEWS.home) return;
  const base = document.currentScript.src.replace(/[^/]*$/, '');
  const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = base + 'cinema.css'; document.head.appendChild(css);
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const mem = { get: () => { try { return localStorage.getItem('br-cine-off') === '1'; } catch (e) { return false; } }, set: (v) => { try { localStorage.setItem('br-cine-off', v ? '1' : '0'); } catch (e) { /* storage unavailable */ } } };
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const ease = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const mix = (a, b, t) => a + (b - a) * t;
  let live = null;

  const home = BR.VIEWS.home, plain = home.render;
  home.render = (...a) => {
    stop(); plain(...a);
    if (calm.matches) return;
    if (mem.get()) return replayLink();
    start();
  };
  document.addEventListener('br:route', (e) => { if (e.detail !== 'home') stop(); });
  function replayLink() {
    const head = document.querySelector('.home-head'); if (!head) return;
    const p = document.createElement('p'); p.className = 'cine-replay';
    p.innerHTML = '<button type="button" class="link-btn">▶ Play the opening</button>';
    p.firstChild.addEventListener('click', () => { mem.set(false); p.remove(); start(); window.scrollTo(0, 0); });
    head.prepend(p);
  }
  function stop() { if (live) { live(); live = null; } }

  // The board shows the same real numbers as the "U.S. this week" strip on this page.
  function boardRows() {
    const s = document.querySelector('.us-strip'); if (!s) return null;
    const rows = [...s.querySelectorAll('.us-strip-nums > div')].map((d) => {
      const c = [...d.children].slice(2).map((x) => x.textContent.trim()).join(' ');
      return [d.querySelector('.k').textContent.trim(), d.querySelector('strong').textContent.trim(), c];
    }).filter((r) => /\d/.test(r[1]));
    const h = s.querySelector('.us-strip-head').textContent.replace(/\s+/g, ' ');
    const when = (h.match(/U\.S\. (this week|week of .*?)(?= \d+ cattle| \d[\d,]* cattle|$)/) || [])[1] || 'this week';
    return rows.length ? { rows, when } : null;
  }

  function start() {
    const app = document.getElementById('app'), data = boardRows();
    const sec = document.createElement('section'); sec.id = 'cine'; sec.setAttribute('aria-label', 'Opening: the drive to the sale barn');
    sec.innerHTML = `<div class="cine-stage"><canvas aria-hidden="true"></canvas><svg class="cine-grain" width="120%" height="120%" aria-hidden="true"><filter id="cine-n"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2"/><feColorMatrix type="saturate" values="0"/></filter><rect width="100%" height="100%" filter="url(#cine-n)"/></svg>
      <div class="cine-vig"></div><div class="cine-bar t"></div><div class="cine-bar b"></div><div class="cine-fade"></div>
      <button type="button" class="cine-btn cine-skip" data-c="skip">Skip</button>
      <div class="shot" data-in="-1" data-out=".13"><h1>Know before you load.</h1><p>Real sale barn prices for cattle, hogs, sheep and goats. Free to look up.</p><div class="cine-btns"><button type="button" class="cine-btn main" data-c="play">▶ Ride along</button><button type="button" class="cine-btn" data-c="down">Pick your state</button></div></div>
      <div class="shot" data-in=".18" data-out=".32"><h2>Up before the sun.</h2><p>Cattle are sorted, loaded and headed to town.</p></div>
      <div class="shot" data-in=".37" data-out=".52"><h2>The only question is what they'll bring.</h2></div>
      <div class="shot" data-in=".57" data-out=".69"><h2>Come on in.</h2></div>
      <div class="shot end" data-in=".86" data-out="2"><div class="cine-btns"><button type="button" class="cine-btn main" data-c="down">See prices in your state ↓</button></div></div>
      <div class="cine-prog"></div></div>`;
    app.parentNode.insertBefore(sec, app);
    document.documentElement.classList.add('cine-on');
    const stage = sec.querySelector('.cine-stage'), canvas = sec.querySelector('canvas'), prog = sec.querySelector('.cine-prog'), fade = sec.querySelector('.cine-fade');
    const shots = [...sec.querySelectorAll('.shot')].map((el) => ({ el, a: +el.dataset.in, b: +el.dataset.out }));
    let raf = 0, dead = false, film = null, t = 0, playing = 0, last = 0, seen = true;
    const hdr = () => { const h = document.querySelector('.site-header'); sec.style.setProperty('--cine-top', (h && /sticky|fixed/.test(getComputedStyle(h).position) ? h.offsetHeight : 0) + 'px'); }; hdr();
    const off = () => parseFloat(sec.style.getPropertyValue('--cine-top')) || 0;
    const range = () => Math.max(1, sec.offsetHeight - stage.offsetHeight);
    const top = () => sec.getBoundingClientRect().top + scrollY - off();
    const target = () => clamp((scrollY - top()) / range());
    const toPage = () => { playing = 0; window.scrollTo(0, app.getBoundingClientRect().top + scrollY - off()); };
    sec.addEventListener('click', (e) => {
      const b = e.target.closest('[data-c]'); if (!b) return;
      if (b.dataset.c === 'play') { playing = 1; window.scrollTo(0, Math.max(scrollY, top())); }
      if (b.dataset.c === 'down') toPage();
      if (b.dataset.c === 'skip') { mem.set(true); stop(); window.scrollTo(0, 0); replayLink(); }
    });
    // Touching the wheel, screen or keys takes over from Play.
    const grab = (e) => { if (!(e.target.closest && e.target.closest('[data-c="play"]'))) playing = 0; };
    ['wheel', 'touchstart', 'keydown'].forEach((k) => addEventListener(k, grab, { passive: true }));
    const io = new IntersectionObserver((x) => { seen = x[0].isIntersecting; document.documentElement.classList.toggle('cine-on', seen); if (seen && !raf && !dead) { last = 0; raf = requestAnimationFrame(tick); } }); io.observe(sec);
    function tick(now) {
      raf = 0; if (dead || !seen) return;
      const dt = Math.min(.05, last ? (now - last) / 1000 : .016); last = now;
      if (playing) { playing = Math.min(1, playing); const next = target() + dt / 24; window.scrollTo(0, top() + Math.min(.995, next) * range() + .6); if (next >= .99) playing = 0; }
      t += (target() - t) * (1 - Math.exp(-dt * 5)); if (Math.abs(target() - t) < 1e-4) t = target();
      paint(); if (film) film.draw(t, now / 1000, dt);
      raf = requestAnimationFrame(tick);
    }
    function paint() {
      shots.forEach((s) => { const o = Math.min(ease(s.a, s.a + .035, t), 1 - ease(s.b - .035, s.b, t)); s.el.style.opacity = o; s.el.style.visibility = o > .02 ? 'visible' : 'hidden'; s.el.style.transform = `translateY(${(1 - o) * (t < (s.a + s.b) / 2 ? 26 : -18)}px)`; });
      prog.style.transform = `scaleX(${t})`;
      fade.style.opacity = 0;
    }
    const size = () => { hdr(); if (film) film.size(stage.clientWidth, stage.clientHeight); };
    const still = () => { if (!dead) sec.classList.add('still'); };
    addEventListener('resize', size);
    live = () => { dead = true; cancelAnimationFrame(raf); io.disconnect(); removeEventListener('resize', size); ['wheel', 'touchstart', 'keydown'].forEach((k) => removeEventListener(k, grab)); if (film) film.end(); sec.remove(); document.documentElement.classList.remove('cine-on'); };
    // For tests and for making the still picture.
    window.__cine = { at: (x) => { playing = 0; window.scrollTo(0, top() + x * range()); t = x; paint(); if (film) film.draw(x, 12, .016); }, ready: () => !!film };
    paint(); raf = requestAnimationFrame(tick);
    if (navigator.connection && navigator.connection.saveData) return still();
    load(base + 'three.min.js').then(() => Promise.all([document.fonts ? document.fonts.load('40px "Alfa Slab One"') : 0, document.fonts ? document.fonts.load('700 40px "Barlow Condensed"') : 0]).catch(() => 0)).then(() => {
      if (dead) return; film = makeFilm(window.THREE, canvas, data, still); size(); film.draw(t, 0, .016); sec.classList.add('ready');
    }).catch(still); // No 3D on this device: one still picture with the headline.
  }
  function load(src) {
    if (window.THREE) return Promise.resolve();
    return new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
  }

  // ------------------------------------------------------------------ the film
  function makeFilm(T, canvas, data, still) {
    const small = innerWidth < 760;
    const R = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    R.setPixelRatio(Math.min(devicePixelRatio || 1, small ? 1.6 : 1.5));
    R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
    R.shadowMap.enabled = !small; R.shadowMap.type = T.PCFSoftShadowMap;
    const S = new T.Scene(), cam = new T.PerspectiveCamera(42, 1, .1, 900);
    S.fog = new T.Fog(0x101a2e, 30, 330);
    let sd = 41; const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647;
    const std = (o) => new T.MeshStandardMaterial(Object.assign({ roughness: .95, metalness: 0 }, o));
    const box = (w, h, d, m, x, y, z, p) => { const b = new T.Mesh(new T.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; (p || S).add(b); return b; };
    const tex = (w, h, f, rx, ry) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const x = new T.CanvasTexture(c); x.colorSpace = T.SRGBColorSpace; x.anisotropy = 4; if (rx) { x.wrapS = x.wrapT = T.RepeatWrapping; x.repeat.set(rx, ry); } return x; };
    const glowTex = tex(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.2, 'rgba(255,255,255,.45)'); r.addColorStop(.5, 'rgba(255,255,255,.1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
    const glow = (c, s, x, y, z, o, p) => { const k = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: c, transparent: true, opacity: o, blending: T.AdditiveBlending, depthWrite: false, fog: false })); k.scale.set(s, s, 1); k.position.set(x, y, z); (p || S).add(k); return k; };

    // Sky: night blue turning to a gold sunrise, sun coming up to the right of the barn.
    const sunDir = new T.Vector3(.36, .03, -1).normalize();
    const skyU = { top: { value: new T.Color() }, mid: { value: new T.Color() }, low: { value: new T.Color() }, sun: { value: sunDir }, glow: { value: 0 } };
    const sky = new T.Mesh(new T.SphereGeometry(600, 40, 24), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: skyU,
      vertexShader: 'varying vec3 d; void main(){ d=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec3 d; uniform vec3 top,mid,low,sun; uniform float glow;
        float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
        void main(){ vec3 v=normalize(d); float y=max(v.y,0.); vec3 c=mix(low,mid,smoothstep(0.,.16,y)); c=mix(c,top,smoothstep(.1,.55,y));
          float s=max(dot(v,sun),0.); c+=vec3(1.,.55,.2)*pow(s,14.)*.55*glow+vec3(1.,.75,.42)*pow(s,180.)*1.2*glow+vec3(1.,.93,.75)*smoothstep(.9994,.9997,s)*2.5*glow;
          vec2 q=v.xz/(v.y+.13)*vec2(1.1,3.2); float k=n(q)*.55+n(q*2.3)*.3+n(q*5.1)*.15; k=smoothstep(.5,.82,k)*smoothstep(.02,.12,v.y)*(1.-smoothstep(.32,.6,v.y));
          c=mix(c,mix(mid*.8,vec3(1.,.55,.36),glow*(.35+.65*pow(s,3.))),k*.62); gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
        }` })); S.add(sky);
    const sp = []; for (let i = 0; i < 900; i++) { const a = rnd() * 6.283, y = .06 + rnd() * .94, r = Math.sqrt(1 - y * y); sp.push(Math.cos(a) * r * 560, y * 560, Math.sin(a) * r * 560); }
    const starG = new T.BufferGeometry(); starG.setAttribute('position', new T.Float32BufferAttribute(sp, 3));
    const stars = new T.Points(starG, new T.PointsMaterial({ color: 0xdfe9ff, size: small ? 1.6 : 1.9, sizeAttenuation: false, transparent: true, fog: false, depthWrite: false })); S.add(stars);

    // Land
    const wave = (x, z) => Math.sin(x * .021 + 1.3) * Math.cos(z * .017) * 5 + Math.sin(x * .052 + z * .031) * 1.7 + Math.sin(z * .06 - x * .011) * 1.2;
    const land = (x, z) => { const off = ease(9, 70, Math.abs(x)), barn = ease(34, 90, Math.hypot(x * .9, z + 172)), far = ease(230, 420, -z) * 16; return (wave(x, z) + 3.5) * off * barn + far * barn * (.6 + .4 * Math.sin(x * .013 + 2)); };
    const gG = new T.PlaneGeometry(900, 760, small ? 110 : 180, small ? 100 : 160); gG.rotateX(-Math.PI / 2); gG.translate(0, 0, -260);
    const gp = gG.attributes.position, gc = []; const c1 = new T.Color(0x5d6a2f), c2 = new T.Color(0x9a8440), cc = new T.Color();
    for (let i = 0; i < gp.count; i++) { const x = gp.getX(i), z = gp.getZ(i); gp.setY(i, land(x, z) - .02); cc.copy(c1).lerp(c2, clamp(.5 + .5 * Math.sin(x * .09 + z * .05) * Math.cos(z * .12) + (rnd() - .5) * .35)); gc.push(cc.r, cc.g, cc.b); }
    gG.setAttribute('color', new T.Float32BufferAttribute(gc, 3)); gG.computeVertexNormals();
    const ground = new T.Mesh(gG, std({ vertexColors: true })); ground.receiveShadow = true; S.add(ground);
    const roadT = tex(256, 512, (g, w, h) => { g.fillStyle = '#8b7a62'; g.fillRect(0, 0, w, h); for (let i = 0; i < 5200; i++) { const v = 90 + rnd() * 110; g.fillStyle = `rgba(${v + 18},${v},${v - 24},.5)`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 3, 1 + rnd() * 3); } [.27, .73].forEach((u) => { const r = g.createLinearGradient(w * (u - .13), 0, w * (u + .13), 0); r.addColorStop(0, 'rgba(60,46,34,0)'); r.addColorStop(.5, 'rgba(60,46,34,.55)'); r.addColorStop(1, 'rgba(60,46,34,0)'); g.fillStyle = r; g.fillRect(0, 0, w, h); }); g.fillStyle = 'rgba(96,104,48,.35)'; g.fillRect(w * .46, 0, w * .08, h); }, 1, 34);
    const road = new T.Mesh(new T.PlaneGeometry(6, 240), std({ map: roadT })); road.rotation.x = -Math.PI / 2; road.position.set(0, .03, -40); road.receiveShadow = true; S.add(road);
    const lot = new T.Mesh(new T.CircleGeometry(26, 40), std({ map: tex(256, 256, (g) => { g.fillStyle = '#8b7a62'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 4000; i++) { const v = 90 + rnd() * 100; g.fillStyle = `rgba(${v + 18},${v},${v - 24},.5)`; g.fillRect(rnd() * 256, rnd() * 256, 2, 2); } }, 9, 9) })); lot.rotation.x = -Math.PI / 2; lot.position.set(4, .025, -133); lot.receiveShadow = true; S.add(lot);

    // Grass along the road
    const M4 = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), P = new T.Vector3(), V = new T.Vector3();
    const inst = (geo, mat, n, f, p) => { const m = new T.InstancedMesh(geo, mat, n); for (let i = 0; i < n; i++) { f(i); M4.compose(P, Q.setFromEuler(E), V); m.setMatrixAt(i, M4); } m.frustumCulled = false; (p || S).add(m); return m; };
    const blade = new T.BufferGeometry(); const bv = []; for (let k = 0; k < 5; k++) { const a = k * 1.256, x = Math.cos(a) * .16, z = Math.sin(a) * .16, w = .035; bv.push(x * .4 - w, 0, z * .4, x * .4 + w, 0, z * .4, x * 1.7, .5 + .2 * (k % 2), z * 1.7); } blade.setAttribute('position', new T.Float32BufferAttribute(bv, 3)); blade.computeVertexNormals();
    const grassM = std({ color: 0xb29a4e, side: T.DoubleSide });
    const grass = inst(blade, grassM, small ? 5000 : 14000, () => { const s = rnd() < .5 ? -1 : 1, x = s * (3.1 + Math.pow(rnd(), 1.8) * 24), z = 40 - rnd() * 182; P.set(x, land(x, z) - .03, z); E.set(0, rnd() * 6, 0); const k = .55 + rnd() * 1.05; V.set(k, k * (.45 + rnd() * .6), k); });
    const gcol = new T.Color(); for (let i = 0; i < grass.count; i++) { gcol.setHSL(.115 + rnd() * .06, .36 + rnd() * .2, .3 + rnd() * .24); grass.setColorAt(i, gcol); }

    // Fences, power poles, ranch gate
    const wood = std({ color: 0x5b4636 }), woodDk = std({ color: 0x3b2c22 }), steel = std({ color: 0x9aa2a8, roughness: .45, metalness: .6 });
    const posts = inst(new T.CylinderGeometry(.075, .09, 1.5, 6), wood, 94, (i) => { const s = i % 2 ? 1 : -1, z = 40 - Math.floor(i / 2) * 3.8; P.set(s * 5.4 + (rnd() - .5) * .1, .72 + land(5.4, z), z); E.set((rnd() - .5) * .09, 0, (rnd() - .5) * .09); V.set(1, 1, 1); }); posts.castShadow = true;
    [-1, 1].forEach((s) => [.45, .8, 1.15, 1.38].forEach((y) => box(.018, .018, 178, steel, s * 5.4, y, -48)));
    for (let i = 0; i < 6; i++) { const z = 22 - i * 34, x = 11.5, y = land(x, z); const c = new T.Mesh(new T.CylinderGeometry(.12, .17, 9, 7), woodDk); c.position.set(x, y + 4.5, z); c.castShadow = true; S.add(c); box(2.2, .13, .13, woodDk, x, y + 8.4, z); }
    [-1, 1].forEach((s) => { const pts = []; for (let i = 0; i < 5; i++) for (let k = 0; k <= 12; k++) { const u = k / 12, z = 22 - (i + u) * 34, y = mix(land(11.5, 22 - i * 34), land(11.5, 22 - (i + 1) * 34), u) + 8.5 - Math.sin(u * Math.PI) * .9; pts.push(new T.Vector3(11.5 + s * .95, y, z)); } S.add(new T.Line(new T.BufferGeometry().setFromPoints(pts), new T.LineBasicMaterial({ color: 0x14110f }))); });
    [-1, 1].forEach((s) => box(.42, 6.4, .42, woodDk, s * 4.3, 3.2, -22)); box(10.2, .4, .42, woodDk, 0, 6.2, -22);
    const signT = tex(1024, 220, (g, w, h) => { g.fillStyle = '#2a1d15'; g.fillRect(0, 0, w, h); g.strokeStyle = '#c8922a'; g.lineWidth = 8; g.strokeRect(14, 14, w - 28, h - 28); g.fillStyle = '#f7e7c4'; g.font = '128px "Alfa Slab One", Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('BarnRing', w / 2, h / 2 + 8); });
    const signM = std({ map: signT, emissiveMap: signT, emissive: 0xffffff, emissiveIntensity: .35 }); box(5, 1.08, .12, signM, 0, 5.25, -21.8); [-1.9, 1.9].forEach((x) => box(.05, .4, .05, steel, x, 5.9, -22));

    // Cattle: a side-on outline given some thickness
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path'); path.setAttribute('d', 'M10 22C7 20 5 27 5 41l3 8 2-9c1-6 1-9 3-12 0 8 1 13 5 18l-2 25h8l2-19c3-1 5-3 7-5l3 24h7l1-20c10 3 21 3 29 0l1 20h8l1-22 3-3 3 25h7l-1-28c4-4 6-7 7-11 4 3 8 5 12 4 5-1 6-4 4-7l-7-11c1-3 4-4 7-4-3-4-8-4-11-2-3-3-8-3-11 0-9 5-20 5-33 4-16-1-36-3-50 3z');
    const L = path.getTotalLength(), pts = Array.from({ length: 130 }, (_, i) => { const p = path.getPointAtLength(L * i / 130); return new T.Vector2((p.x - 62) * .0205, (71 - p.y) * .0205); });
    const cowG = new T.ExtrudeGeometry(new T.Shape(pts), { depth: .16, bevelEnabled: true, bevelThickness: .17, bevelSize: .035, bevelSegments: 3 }); cowG.translate(0, .03, -.08); cowG.computeVertexNormals();
    const hides = [0x17120f, 0x17120f, 0x3d2114, 0x5a2f1b, 0x221a16].map((c) => std({ color: c, roughness: .85 })), tagM = std({ color: 0xffb81f, emissive: 0xffa000, emissiveIntensity: .25 });
    const cow = (x, z, r, s, h, p) => { const g = new T.Group(), m = new T.Mesh(cowG, hides[h % 5]); m.castShadow = true; g.add(m); [-.27, .27].forEach((q) => { const k = new T.Mesh(new T.BoxGeometry(.09, .12, .01), tagM); k.position.set(.76, 1.16, q); g.add(k); }); g.position.set(x, p ? 0 : land(x, z), z); g.rotation.y = r; g.scale.setScalar(s); (p || S).add(g); return g; };
    const herd = [[-9, 8, .3, 1.05], [-13, 2, 2.8, 1], [-10.5, 4.5, .1, .62], [-17, -10, .5, 1], [9.5, -6, 3.3, 1.05], [14, -14, .4, 1], [11.5, -10, 2.9, .6], [-9.5, -34, 3.4, 1.05], [-14, -40, .2, 1], [-20, -30, 2.7, 1], [10, -48, .15, 1], [15, -55, 3, 1.05], [9, -52, 3.4, .62], [-11, -68, .4, 1], [-16, -76, 3, 1], [12, -80, 2.9, 1]].map((c, i) => cow(c[0], c[1], c[2], c[3], i * 3 + (i >> 2)));

    // The truck and stock trailer we follow in
    const rig = new T.Group(); S.add(rig);
    const alu = std({ color: 0xb9bec2, roughness: .42, metalness: .55 }), dark = std({ color: 0x14161a }), paint = std({ color: 0x7c1f18, roughness: .4, metalness: .3 }), tyre = std({ color: 0x0c0c0d });
    box(2.15, .5, 7, alu, 0, .95, 0, rig); box(2.15, .16, 7, alu, 0, 2.55, 0, rig); box(2.02, 1.3, 6.8, dark, 0, 1.8, 0, rig);
    [1.42, 1.78, 2.14].forEach((y) => { [-1.06, 1.06].forEach((x) => box(.06, .16, 7, alu, x, y, 0, rig)); box(2.1, .15, .06, alu, 0, y, 3.5, rig); });
    [-1.04, 0, 1.04].forEach((x) => box(.09, 2, .08, alu, x, 1.65, 3.5, rig)); box(2.2, .1, .1, dark, 0, .66, 3.52, rig);
    box(1.95, 1, 5.4, paint, 0, 1.1, -7.2, rig); box(1.8, .75, 2.4, paint, 0, 1.95, -7.5, rig); box(1.6, .5, .05, dark, 0, 2, -6.28, rig);
    const wheel = new T.CylinderGeometry(.4, .4, .26, 18); wheel.rotateZ(Math.PI / 2); const wheels = [[.9, .5], [.9, 1.5], [.92, -5.5], [.92, -9]].flatMap(([x, z]) => [-1, 1].map((s) => { const w = new T.Mesh(wheel, tyre); w.position.set(s * x, .4, z); rig.add(w); return w; }));
    const tailM = new T.MeshBasicMaterial({ color: 0xff2a1a }); [-.92, .92].forEach((x) => { const q = new T.Mesh(new T.BoxGeometry(.2, .13, .04), tailM); q.position.set(x, .92, 3.55); rig.add(q); });
    const tails = [-.92, .92].map((x) => glow(0xff3a20, 1.3, x, .92, 3.75, .8, rig)); const headL = [-.7, .7].map((x) => glow(0xffe2a8, 4.6, x, 1.05, -10.3, .5, rig));
    const dN = small ? 60 : 130, dP = Array.from({ length: dN }, () => ({ x: rnd(), y: rnd(), l: rnd(), s: rnd() })); const dG = new T.BufferGeometry(); dG.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(dN * 3), 3));
    const dust = new T.Points(dG, new T.PointsMaterial({ map: glowTex, color: 0xd9a878, size: 2.6, transparent: true, opacity: .12, depthWrite: false })); dust.frustumCulled = false; S.add(dust);

    // The sale barn
    const barn = new T.Group(); barn.position.set(0, 0, -150); S.add(barn);
    const plank = (a, b, n) => (g, w, h) => { g.fillStyle = a; g.fillRect(0, 0, w, h); for (let i = 0; i < n; i++) { const x = i * w / n; g.fillStyle = `rgba(0,0,0,${.04 + rnd() * .16})`; g.fillRect(x, 0, w / n, h); g.fillStyle = b; g.fillRect(x, 0, 2.5, h); } for (let i = 0; i < 420; i++) { g.fillStyle = `rgba(${rnd() < .5 ? '0,0,0' : '255,220,180'},${rnd() * .09})`; g.fillRect(rnd() * w, rnd() * h, 1.5, 12 + rnd() * 60); } };
    const redT = tex(512, 512, plank('#96281d', 'rgba(20,4,2,.65)', 16), .16, .16), redM = std({ map: redT, side: T.DoubleSide }), white = std({ color: 0xf1e9d8 }), inT = tex(512, 512, plank('#6d4a30', 'rgba(15,8,4,.6)', 12), .14, .14), inM = std({ map: inT, side: T.DoubleSide }), roofM = std({ color: 0x4b5055, roughness: .6, metalness: .35, side: T.DoubleSide });
    const HW = 12, EV = 6.4, KX = 8, KY = 10.6, PK = 13.2, DP = 42;
    const gable = () => { const s = new T.Shape(); s.moveTo(-HW, 0); s.lineTo(-HW, EV); s.lineTo(-KX, KY); s.lineTo(0, PK); s.lineTo(KX, KY); s.lineTo(HW, EV); s.lineTo(HW, 0); s.lineTo(-HW, 0); return s; };
    const fs = gable(), hole = new T.Path(); hole.moveTo(-3.2, 0); hole.lineTo(-3.2, 5.4); hole.lineTo(3.2, 5.4); hole.lineTo(3.2, 0); hole.lineTo(-3.2, 0); fs.holes.push(hole);
    const front = new T.Mesh(new T.ShapeGeometry(fs), redM); front.castShadow = true; barn.add(front); const frontIn = new T.Mesh(new T.ShapeGeometry(fs), inM); frontIn.position.z = -.25; barn.add(frontIn);
    const back = new T.Mesh(new T.ShapeGeometry(gable()), inM); back.position.z = -DP; barn.add(back);
    [-1, 1].forEach((s) => { const w = new T.Mesh(new T.PlaneGeometry(DP, EV), redM); w.rotation.y = Math.PI / 2; w.position.set(s * HW, EV / 2, -DP / 2); w.castShadow = true; barn.add(w); const wi = new T.Mesh(new T.PlaneGeometry(DP, EV), inM); wi.rotation.y = Math.PI / 2; wi.position.set(s * (HW - .2), EV / 2, -DP / 2); barn.add(wi); });
    const slab = (x1, y1, x2, y2, m, z0, d, th) => { const l = Math.hypot(x2 - x1, y2 - y1), b = box(l, th, d, m, (x1 + x2) / 2, (y1 + y2) / 2, z0 - d / 2, barn); b.rotation.z = Math.atan2(y2 - y1, x2 - x1); return b; };
    [-1, 1].forEach((s) => { slab(s * (HW + .7), EV - .75, s * KX, KY + .12, roofM, .8, DP + 1.6, .16); slab(s * (KX + .05), KY + .08, 0, PK + .12, roofM, .8, DP + 1.6, .16); slab(s * (HW + .55), EV - .7, s * KX, KY - .05, white, .92, .16, .42); slab(s * KX, KY - .08, 0, PK - .05, white, .92, .16, .42); box(.4, EV, .14, white, s * (HW - .2), EV / 2, .08, barn);
      slab(s * (HW - .3), EV - .1, s * (KX - .05), KY - .15, inM, -.3, DP - .6, .06); slab(s * KX, KY - .15, 0, PK - .15, inM, -.3, DP - .6, .06); });
    box(.32, 5.6, .16, white, -3.36, 2.8, .1, barn); box(.32, 5.6, .16, white, 3.36, 2.8, .1, barn); box(7.1, .34, .16, white, 0, 5.57, .1, barn);
    box(2.3, 2.1, .1, std({ color: 0x5e1710 }), 0, 10.2, .06, barn); [[2.5, .18, 0, 11.3], [2.5, .18, 0, 9.1], [.18, 2.3, -1.2, 10.2], [.18, 2.3, 1.2, 10.2]].forEach((q) => box(q[0], q[1], .16, white, q[2], q[3], .1, barn));
    const saleT = tex(1024, 190, (g, w, h) => { g.fillStyle = '#f4ead2'; g.fillRect(0, 0, w, h); g.strokeStyle = '#1b1714'; g.lineWidth = 10; g.strokeRect(10, 10, w - 20, h - 20); g.fillStyle = '#1b1714'; g.font = '104px "Alfa Slab One", Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('SALE TODAY', w / 2, h / 2 + 6); });
    box(8.4, 1.55, .14, std({ map: saleT, emissiveMap: saleT, emissive: 0xffe0b0, emissiveIntensity: .32 }), 0, 7.35, .12, barn);
    const winM = new T.MeshBasicMaterial({ color: 0xffc66a }); [-7.6, 7.6].forEach((x) => { const p = new T.Mesh(new T.PlaneGeometry(1.9, 1.9), winM); p.position.set(x, 3.4, .06); barn.add(p); box(2.3, .2, .12, white, x, 4.42, .1, barn); box(2.3, .2, .12, white, x, 2.38, .1, barn); [-1.05, 0, 1.05].forEach((k) => box(k ? .2 : .1, 2, .12, white, x + k, 3.4, .1, barn)); box(1.9, .1, .12, white, x, 3.4, .1, barn); glow(0xffa94a, 5, x, 3.4, .5, .3, barn); });
    const doorT = tex(512, 512, plank('#7f2118', 'rgba(20,4,2,.7)', 8)); const doors = [-1, 1].map((s) => { const g = new T.Group(); g.position.set(s * 1.6, 2.7, .24); box(3.2, 5.4, .12, std({ map: doorT }), 0, 0, 0, g); box(3.2, .24, .05, white, 0, 2.55, .08, g); box(3.2, .24, .05, white, 0, -2.55, .08, g); box(.24, 5.2, .05, white, -1.45, 0, .08, g); box(.24, 5.2, .05, white, 1.45, 0, .08, g); const x = box(.22, 5.75, .045, white, 0, 0, .08, g); x.rotation.z = s * .515; barn.add(g); return g; });
    box(13.4, .12, .12, steel, 0, 5.5, .34, barn);
    const lamps = [-4.4, 4.4].map((x) => { box(.12, .12, .8, dark, x, 5.2, .4, barn); const c = new T.Mesh(new T.ConeGeometry(.42, .34, 16, 1, true), std({ color: 0x1f3a2c, side: T.DoubleSide })); c.position.set(x, 5.1, .85); barn.add(c); const l = new T.PointLight(0xffd2a0, 30, 18, 2); l.position.set(x, 4.6, 1.3); barn.add(l); glow(0xffb45e, 3.4, x, 4.9, .95, .85, barn); return l; });
    const spill = new T.PointLight(0xffb866, 0, 40, 1.6); spill.position.set(0, 3.2, -3); barn.add(spill); const doorGlow = glow(0xffb45a, 17, 0, 3, -2, 0, barn);

    // Inside: ring, bleachers, crowd, auction block, board
    const ins = new T.Group(); barn.add(ins); const RZ = -25;
    const floor = new T.Mesh(new T.PlaneGeometry(HW * 2, DP), std({ map: tex(256, 256, (g) => { g.fillStyle = '#9c7a50'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 6000; i++) { const v = rnd() * 90; g.fillStyle = `rgba(${130 + v},${95 + v},${55 + v * .8},.55)`; g.fillRect(rnd() * 256, rnd() * 256, 1 + rnd() * 4, 1.4); } }, 8, 14) })); floor.rotation.x = -Math.PI / 2; floor.position.set(0, .06, -DP / 2); ins.add(floor);
    const pipe = std({ color: 0x2f5b46, roughness: .5, metalness: .35 }); [.35, .75, 1.15, 1.6].forEach((y) => { const r = new T.Mesh(new T.TorusGeometry(5.6, .045, 8, 60), pipe); r.rotation.x = Math.PI / 2; r.position.set(0, y, RZ); ins.add(r); }); for (let i = 0; i < 20; i++) { const a = i / 20 * 6.283, c = new T.Mesh(new T.CylinderGeometry(.06, .06, 1.7, 8), pipe); c.position.set(Math.cos(a) * 5.6, .85, RZ + Math.sin(a) * 5.6); ins.add(c); }
    const seatM = std({ color: 0x7a5636 }); [-1, 1].forEach((s) => { for (let k = 0; k < 4; k++) box(1.35, .5 * (k + 1), 22, seatM, s * (6.75 + k * 1.35), .25 * (k + 1), RZ + 1, ins); });
    const torso = new T.LatheGeometry([[0, 0], [.2, .02], [.19, .3], [.235, .62], [.245, .78], [.2, .9], [.08, .96], [.06, 1.06], [0, 1.06]].map((q) => new T.Vector2(q[0], q[1])), 14).scale(.82, 1, 1.12);
    const folk = []; [-1, 1].forEach((s) => { for (let k = 0; k < 4; k++) for (let i = 0; i < 17; i++) if (rnd() < .76) folk.push([s * (6.8 + k * 1.35), .5 * (k + 1), RZ - 9 + i * 1.25 + rnd() * .3, -s]); });
    const shirts = [0x24364d, 0x4f2019, 0x2f3a2b, 0x4b392a, 0x5f594e, 0x1c222b], sc = new T.Color(); const PG = (g, m, dy, dx, sx) => inst(g, m, folk.length, (i) => { const f = folk[i]; P.set(f[0] + f[3] * dx, f[1] + dy, f[2]); E.set(0, 0, f[3] * -.08); V.set(sx || 1, 1, sx || 1); }, ins);
    const bodies = PG(torso, std({}), 0, 0); folk.forEach((f, i) => bodies.setColorAt(i, sc.setHex(shirts[rnd() * 6 | 0])));
    PG(new T.CapsuleGeometry(.12, .4, 3, 6).rotateZ(Math.PI / 2).scale(1, 1, 1.9), std({ color: 0x182236 }), .12, .3); PG(new T.SphereGeometry(.14, 12, 10), std({ color: 0xb98a68 }), 1.08, .03);
    const hatC = new Array(folk.length).fill(0).map(() => [0xb9a988, 0x1f1814, 0x6a5037, 0x2f261f][rnd() * 4 | 0]); [PG(new T.CylinderGeometry(.27, .27, .025, 18), std({}), 1.17, .03), PG(new T.CylinderGeometry(.115, .145, .17, 12), std({}), 1.26, .03)].forEach((m) => hatC.forEach((h, i) => m.setColorAt(i, sc.setHex(h))));
    box(6.4, 1.9, 2, std({ map: inT, color: 0xd9b48c }), 0, .95, RZ - 7.6, ins); box(6.7, .14, 2.3, seatM, 0, 1.95, RZ - 7.6, ins); box(6.4, .8, .12, seatM, 0, 2.35, RZ - 6.6, ins);
    [[-1.2, 0x7a2b22], [.1, 0x2f4a6d], [1.4, 0x8c8474]].forEach(([x, c]) => { const g = new T.Group(); g.position.set(x, 2, RZ - 7.5); const b = new T.Mesh(torso, std({ color: c })); b.rotation.y = Math.PI / 2; b.position.y = .05; const h = new T.Mesh(new T.SphereGeometry(.15, 12, 10), std({ color: 0xb98a68 })); h.position.y = 1.18; const r = new T.Mesh(new T.CylinderGeometry(.29, .29, .025, 18), std({ color: 0xe2d3b0 })); r.position.y = 1.28; const k = new T.Mesh(new T.CylinderGeometry(.12, .15, .18, 12), std({ color: 0xe2d3b0 })); k.position.y = 1.37; g.add(b, h, r, k); ins.add(g); });
    const inRing = [cow(0, 0, 0, 1.1, 0, ins), cow(0, 0, 0, 1.05, 3, ins), cow(0, 0, 0, 1.08, 2, ins)];
    for (let i = 1; i < 6; i++) { const z = -i * 7; [-1, 1].forEach((s) => { const a = slab(s * HW, EV - .6, s * KX, KY - .5, woodDk, z, .28, .28); const b = slab(s * KX, KY - .5, 0, PK - .6, woodDk, z, .28, .28); a.castShadow = b.castShadow = false; }); box(HW * 1.62, .26, .26, woodDk, 0, 9.4, z, ins); }
    const coneM = new T.MeshBasicMaterial({ color: 0xffc070, transparent: true, opacity: .035, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false });
    const inL = [[0, RZ, 150], [-7, RZ + 4, 60], [7, RZ + 4, 60], [0, -9, 60]].map(([x, z, p]) => { const l = new T.PointLight(0xffbf78, 0, 34, 1.7); l.position.set(x, 7.6, z); l.userData.p = p; ins.add(l); box(.03, 2.2, .03, dark, x, 9.4, z, ins); const c = new T.Mesh(new T.ConeGeometry(.75, .5, 20, 1, true), std({ color: 0x26302c, side: T.DoubleSide })); c.position.set(x, 8.25, z); ins.add(c); glow(0xffc983, 3.4, x, 7.95, z, .8, ins); const k = new T.Mesh(new T.ConeGeometry(3.6, 7.8, 28, 1, true), coneM); k.position.set(x, 4, z); ins.add(k); return l; });
    const mN = 260, mG = new T.BufferGeometry(); mG.setAttribute('position', new T.Float32BufferAttribute(Array.from({ length: mN * 3 }, (_, i) => i % 3 === 0 ? (rnd() - .5) * 18 : i % 3 === 1 ? .5 + rnd() * 7.5 : -4 - rnd() * 32), 3)); const motes = new T.Points(mG, new T.PointsMaterial({ map: glowTex, color: 0xffdca0, size: .09, transparent: true, opacity: .6, blending: T.AdditiveBlending, depthWrite: false })); ins.add(motes);

    // The sale board, with real numbers
    let board = null, shape = '';
    function drawBoard(tall) {
      const key = tall ? 'p' : 'w'; if (key === shape) return; shape = key; if (board) { ins.remove(board); board.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); }
      board = new T.Group(); const W = tall ? 7.4 : 12, H = tall ? 6 : 5, cw = tall ? 1036 : 1680, ch = tall ? 840 : 700;
      const bt = tex(cw, ch, (g) => {
        g.fillStyle = '#0c0b0a'; g.fillRect(0, 0, cw, ch); g.fillStyle = 'rgba(255,190,90,.035)'; for (let y = 0; y < ch; y += 6) g.fillRect(0, y, cw, 2);
        const pad = tall ? 44 : 64; g.textBaseline = 'middle'; g.fillStyle = '#fff3d6'; g.font = `${tall ? 58 : 66}px "Alfa Slab One", Georgia, serif`; g.fillText('U.S. ' + (data ? data.when : ''), pad, tall ? 74 : 78, cw * .72);
        g.textAlign = 'right'; g.fillStyle = '#5fd98a'; g.font = `700 ${tall ? 36 : 38}px "Barlow Condensed", sans-serif`; g.fillText('REAL PRICES', cw - pad, tall ? 76 : 80); g.fillStyle = '#c8922a'; g.fillRect(pad, tall ? 128 : 132, cw - pad * 2, 5);
        const rows = data ? data.rows : [], y0 = tall ? 206 : 200, dy = (ch - y0 - 24) / Math.max(1, rows.length - .3);
        g.shadowBlur = 14; rows.forEach((r, i) => { const y = y0 + i * dy; g.textAlign = 'left'; g.shadowColor = 'transparent'; g.fillStyle = '#f0dfbd'; g.font = `700 ${tall ? 58 : 66}px "Barlow Condensed", sans-serif`; g.fillText(r[0].toUpperCase(), pad, y, cw * .44);
          g.textAlign = 'right'; g.shadowColor = '#ff9d2e'; g.fillStyle = '#ffc04d'; g.font = `700 ${tall ? 82 : 92}px "Barlow Condensed", sans-serif`; g.fillText(r[1], cw - (tall ? 226 : 400), y);
          const up = /▲|\+/.test(r[2]); g.shadowColor = 'transparent'; g.fillStyle = up ? '#5fd98a' : '#ff7a6a'; g.font = `700 ${tall ? 46 : 58}px "Barlow Condensed", sans-serif`; g.fillText(r[2], cw - pad, y); });
      });
      const face = new T.Mesh(new T.PlaneGeometry(W, H), new T.MeshBasicMaterial({ map: bt, toneMapped: false, fog: false })); face.position.z = .14; board.add(face); box(W + .5, H + .5, .2, woodDk, 0, 0, 0, board); board.position.set(0, tall ? 6.95 : 6.3, -DP + 7.2); if (data) ins.add(board);
    }

    const hemi = new T.HemisphereLight(0x9db4ff, 0x4a3a28, .4); S.add(hemi);
    const sun = new T.DirectionalLight(0xffb070, 0); S.add(sun, sun.target); if (!small) { sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); const c = sun.shadow.camera; c.left = c.bottom = -48; c.right = c.top = 48; c.near = 1; c.far = 260; sun.shadow.bias = -.0006; sun.shadow.normalBias = .05; }

    const C = (h) => new T.Color(h); const skyK = [[0, C(0x0a1330), C(0x1d2c57), C(0x5b4a6c)], [.24, C(0x1b2f63), C(0x5f5a8c), C(0xd98058)], [.5, C(0x35619f), C(0xc99aa0), C(0xffb469)], [1, C(0x4d86c6), C(0xe8c7a4), C(0xffd08a)]];
    const curve = (k) => new T.CatmullRomCurve3(k.map((q) => new T.Vector3(q[1], q[2], q[3])), false, 'centripetal');
    const K = [[0, 2.2, 7.2, 47], [.14, .4, 3, 24], [.3, -.3, 2.3, -24], [.46, .2, 2.3, -84], [.58, 0, 2.6, -124], [.68, 0, 2.7, -139], [.78, 0, 2.9, -154], [.88, 0, 3.5, -163], [1, 0, 3.8, -165.5]];
    const A = [[0, 0, 6.4, -150], [.14, 0, 4.6, -150], [.3, 0, 4.2, -150], [.46, 0, 4.8, -150], [.58, 0, 5, -152], [.68, 0, 4.2, -160], [.78, 0, 4.6, -185], [.88, 0, 5, -185], [1, 0, 5.1, -185]];
    const at = (k, t, o) => { let i = 0; while (i < k.length - 2 && t > k[i + 1][0]) i++; const a = k[i], b = k[i + 1], h = b[0] - a[0], u = clamp((t - a[0]) / h), p = k[i - 1] || a, n = k[i + 2] || b, u2 = u * u, u3 = u2 * u;
      const f = (c) => { const m0 = p === a ? 0 : (b[c] - p[c]) / (b[0] - p[0]) * h, m1 = n === b ? 0 : (n[c] - a[c]) / (n[0] - a[0]) * h; return (2 * u3 - 3 * u2 + 1) * a[c] + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * b[c] + (u3 - u2) * m1; }; o.set(f(1), f(2), f(3)); };
    const look = new T.Vector3(); let asp = 1.6, gone = false, slow = 0, eco = false;
    canvas.addEventListener('webglcontextlost', () => { gone = true; still(); });

    return {
      size(w, h) { asp = w / h; cam.aspect = asp; R.setSize(w, h, false); drawBoard(asp < .95); },
      draw(t, s, dt) {
        if (gone) return;
        if (dt > .034) slow++; else if (slow > 0) slow -= .5; if (slow > 45 && !eco) { eco = true; R.setPixelRatio(1); R.shadowMap.enabled = false; sun.castShadow = false; grass.count = 2500; S.traverse((o) => { if (o.material && o.material.isMeshStandardMaterial) o.material.needsUpdate = true; }); this.size(canvas.clientWidth, canvas.clientHeight); }
        at(K, t, cam.position); at(A, t, look); const inn = ease(.66, .76, t), day = ease(.02, .52, t), drive = ease(.08, .2, t) * (1 - ease(.44, .56, t));
        cam.position.y += Math.sin(s * 7) * .012 * drive; cam.position.x += Math.sin(s * .5) * .12 * (1 - inn) + Math.sin(s * .4) * .1 * inn; if (asp < .95) look.y -= 34 * (1 - ease(.02, .17, t)); else look.x -= 34 * (1 - ease(.02, .17, t)); cam.lookAt(look);
        const tall = asp < .95; cam.fov = mix(mix(tall ? 58 : 40, tall ? 60 : 44, drive), tall ? 52 : 36, inn); cam.updateProjectionMatrix();
        let i = 0; while (i < skyK.length - 2 && t > skyK[i + 1][0]) i++; const a = skyK[i], b = skyK[i + 1], u = ease(a[0], b[0], t); skyU.top.value.lerpColors(a[1], b[1], u); skyU.mid.value.lerpColors(a[2], b[2], u); skyU.low.value.lerpColors(a[3], b[3], u);
        sunDir.set(.36, mix(-.07, .085, day), -1).normalize(); skyU.glow.value = .25 + .75 * day; stars.material.opacity = 1 - ease(.06, .3, t); sky.position.copy(cam.position); stars.position.copy(cam.position);
        S.fog.color.copy(skyU.low.value).multiplyScalar(mix(.5, .8, day)); S.fog.near = mix(30, 45, day); S.fog.far = mix(300, 380, day); if (inn > .5) { S.fog.color.set(0x2a1a0f); S.fog.near = 20; S.fog.far = 90; }
        hemi.intensity = mix(mix(1.5, 1.6, day), .3, inn); hemi.color.setHex(0x8fa8ff).lerp(C(0xffd9b8), day); sun.intensity = 4.2 * ease(.12, .5, t) * (1 - inn); sun.target.position.set(0, 0, cam.position.z - 34); sun.position.copy(sun.target.position).addScaledVector(sunDir, 130); sun.position.y += 16;
        const open = ease(.52, .67, t); doors.forEach((d, k) => { d.position.x = (k ? 1 : -1) * (1.6 + 3.25 * open); }); spill.intensity = 130 * open * (1 - inn); doorGlow.material.opacity = .55 * open * (1 - ease(.68, .74, t)); lamps.forEach((l) => { l.intensity = 11 * (1 - inn); }); ins.visible = t > .5; inL.forEach((l, k) => { l.intensity = l.userData.p * ease(.5, .7, t) * (1 + Math.sin(s * 3 + k * 2) * .015); }); coneM.opacity = .04 * inn;
        const park = ease(.4, .56, t), rz = Math.max(mix(8, -118, ease(.03, .46, t)), -118); rig.position.set(13 * park * park, .02 + Math.sin(s * 9) * .012 * drive, Math.min(rz, cam.position.z - 15) - 6 * park); if (t > .46) rig.position.z = mix(rig.position.z, -124, ease(.46, .5, t)); rig.rotation.y = -Math.sin(park * Math.PI) * .42; wheels.forEach((w) => { w.rotation.x = rig.position.z / .4; }); tails.forEach((g) => { g.material.opacity = .55 + .45 * ease(.36, .44, t); }); headL.forEach((g) => { g.material.opacity = .5 * (1 - day); }); rig.visible = t < .72;
        const dp = dG.attributes.position; dP.forEach((q, k) => { const l = (q.l + s * .22) % 1; dp.setXYZ(k, rig.position.x + (q.x - .5) * (1.6 + l * 5), .25 + q.y * .5 + l * 1.3, rig.position.z + 4 + l * 11); }); dp.needsUpdate = true; dust.material.opacity = .1 * drive; dust.material.color.setHex(0x6b6a80).lerp(C(0xffc48c), day); dust.visible = drive > .01;
        herd.forEach((h, k) => { h.rotation.z = Math.sin(s * .7 + k) * .008; }); inRing.forEach((c, k) => { const g = s * .16 + k * .95, r = 3.5 - k * .35; c.position.set(Math.cos(g) * r, .06 + Math.abs(Math.sin(s * 4 + k)) * .02, RZ + Math.sin(g) * r); c.rotation.y = -g - Math.PI / 2; });
        motes.rotation.y = Math.sin(s * .05) * .02; motes.position.y = Math.sin(s * .2) * .3;
        R.render(S, cam);
      },
      end() { S.traverse((o) => { if (o.geometry) o.geometry.dispose(); const m = o.material; if (m) (Array.isArray(m) ? m : [m]).forEach((x) => { ['map', 'emissiveMap'].forEach((k) => x[k] && x[k].dispose()); x.dispose(); }); }); R.dispose(); if (R.forceContextLoss) R.forceContextLoss(); }
    };
  }
})();
