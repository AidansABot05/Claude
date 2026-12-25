/* America at night: the country seen from a plane, one light for every sale barn on BarnRing.
   Draws the map only. night/site.js decides which place each page looks at. */
(function () {
  'use strict';
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t, smooth = (t) => t * t * (3 - 2 * t);
  // Albers equal-area for the lower 48: the shape people know. x east, z south, about 100 wide.
  const R = Math.PI / 180, p1 = 29.5 * R, p2 = 45.5 * R, n = (Math.sin(p1) + Math.sin(p2)) / 2, C = Math.cos(p1) ** 2 + 2 * n * Math.sin(p1), r0 = Math.sqrt(C - 2 * n * Math.sin(38 * R)) / n, K = 134;
  const proj = (lat, lng) => { const r = Math.sqrt(C - 2 * n * Math.sin(lat * R)) / n, t = n * (lng + 96) * R; return [r * Math.sin(t) * K, -(r0 - r * Math.cos(t)) * K]; };
  const OUT = ['02', '15', '72', '60', '66', '69', '78'];

  function create(T, canvas, opt) {
    const small = opt.small, G = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    let dpr = Math.min(devicePixelRatio || 1, small ? 2 : 1.6); G.setPixelRatio(dpr); G.setClearColor(0x0c0b0a, 1);
    const S = new T.Scene(), cam = new T.PerspectiveCamera(38, 1, .05, 600); let gone = false;
    canvas.addEventListener('webglcontextlost', () => { gone = true; if (opt.lost) opt.lost(); });
    let sd = 7; const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647;

    // ---- states
    const byFips = {}; Object.entries(window.BR.STATES).forEach(([c, s]) => { byFips[s.fips] = c; });
    const states = {}; const feats = opt.states.filter((f) => !OUT.includes(String(f.id)));
    const linePos = [], coast = [], edge = new Map(); const key = (p) => p[0].toFixed(3) + ',' + p[1].toFixed(3);
    const landG = new T.Group(); S.add(landG);
    const landMat = () => new T.ShaderMaterial({ transparent: false, uniforms: { hot: { value: 0 }, low: { value: 0 }, eye: { value: new T.Vector3() } },
      vertexShader: 'varying vec3 w; void main(){ vec4 q=modelMatrix*vec4(position,1.); w=q.xyz; gl_Position=projectionMatrix*viewMatrix*q; }',
      fragmentShader: `varying vec3 w; uniform float hot,low; uniform vec3 eye;
        float h(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);} float v(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
        void main(){ vec2 p=w.xz; float dist=length(eye-w); float t=v(p*.13)*.62+v(p*.31+9.)*.38;
          vec3 c=mix(vec3(.0085,.0078,.0072),vec3(.026,.0222,.019),t);
          // section roads and fields come up out of the dark as you drop down
          float near=1.-smoothstep(5.,24.,dist); vec2 g=abs(fract(p*3.2)-.5); vec2 fw=fwidth(p*3.2)*1.1; float road=1.-min(smoothstep(0.,fw.x,.5-g.x),smoothstep(0.,fw.y,.5-g.y));
          float f=h(floor(p*3.2)); c*=1.+near*(f-.5)*.9; c+=near*road*vec3(.020,.015,.010);
          c+=hot*vec3(.040,.024,.010)*(.75+.5*t); c*=mix(1.,.5,low); gl_FragColor=vec4(c,1.);
          #include <colorspace_fragment>
        }` });
    feats.forEach((f) => {
      const code = byFips[String(f.id)] || String(f.id), polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
      const st = states[code] = { code, min: [1e9, 1e9], max: [-1e9, -1e9], rings: [], mats: landMat(), hot: 0, want: 0, line: [] }; let big = null, bigN = 0;
      const shapes = polys.map((poly) => { const rs = poly.map((ring) => ring.map((q) => proj(q[1], q[0]))); st.rings.push(rs[0]);
        rs.forEach((ring) => { for (let i = 0; i < ring.length - 1; i++) { const a = ring[i], b = ring[i + 1], ka = key(a), kb = key(b), k = ka < kb ? ka + kb : kb + ka; edge.set(k, edge.has(k) ? null : [a, b]); linePos.push(a[0], 0, a[1], b[0], 0, b[1]); st.line.push(a[0], 0, a[1], b[0], 0, b[1]); } });
        const xs = rs[0].map((q) => q[0]), ys = rs[0].map((q) => q[1]), area = (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys)); if (area > bigN) { bigN = area; big = rs[0]; }
        const s = new T.Shape(rs[0].map((q) => new T.Vector2(q[0], -q[1]))); rs.slice(1).forEach((h) => s.holes.push(new T.Path(h.map((q) => new T.Vector2(q[0], -q[1]))))); return s; });
      big.forEach((q) => { for (let i = 0; i < 2; i++) { st.min[i] = Math.min(st.min[i], q[i]); st.max[i] = Math.max(st.max[i], q[i]); } });
      st.c = [(st.min[0] + st.max[0]) / 2, (st.min[1] + st.max[1]) / 2]; st.w = st.max[0] - st.min[0]; st.h = st.max[1] - st.min[1];
      const g = new T.ShapeGeometry(shapes); g.rotateX(-Math.PI / 2); landG.add(new T.Mesh(g, st.mats));
    });
    edge.forEach((e) => { if (e) coast.push(e); });
    const lines = (arr, color, op, y) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(arr, 3)); const l = new T.LineSegments(g, new T.LineBasicMaterial({ color, transparent: true, opacity: op, depthWrite: false })); l.position.y = y; l.renderOrder = 1; S.add(l); return l; };
    const border = lines(linePos, 0x9a7b55, .3, .01); lines(coast.flatMap(([a, b]) => [a[0], 0, a[1], b[0], 0, b[1]]), 0xd8b58a, .55, .015);
    // The country has some thickness, so the edge catches the light when the camera tilts.
    const wall = []; coast.forEach(([a, b]) => wall.push(a[0], 0, a[1], b[0], 0, b[1], a[0], -.9, a[1], b[0], 0, b[1], b[0], -.9, b[1], a[0], -.9, a[1]));
    const wg = new T.BufferGeometry(); wg.setAttribute('position', new T.Float32BufferAttribute(wall, 3)); S.add(new T.Mesh(wg, new T.ShaderMaterial({ side: T.DoubleSide, vertexShader: 'varying float y; void main(){ y=position.y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying float y; void main(){ float k=smoothstep(-.9,0.,y); gl_FragColor=vec4(mix(vec3(.012,.011,.011),vec3(.075,.056,.038),k*k),1.);\n#include <colorspace_fragment>\n}' })));
    // Dark water below, with a warm haze under the coastline
    const sea = new T.Mesh(new T.PlaneGeometry(700, 700), new T.ShaderMaterial({ vertexShader: 'varying vec2 p; void main(){ p=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 p; void main(){ float d=length(p*vec2(.62,1.)); vec3 c=mix(vec3(.0085,.0076,.007),vec3(.0022,.002,.0019),smoothstep(12.,75.,d)); gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}' })); sea.rotation.x = -Math.PI / 2; sea.position.y = -1; S.add(sea);
    const hot = new T.LineSegments(new T.BufferGeometry(), new T.LineBasicMaterial({ color: 0xffc36b, transparent: true, opacity: 0, depthWrite: false })); hot.position.y = .03; hot.renderOrder = 2; S.add(hot); let hotCode = null;
    const outline = (c) => { if (c === hotCode) return; hotCode = c; hot.geometry.dispose(); hot.geometry = new T.BufferGeometry(); hot.geometry.setAttribute('position', new T.Float32BufferAttribute(c && states[c] ? states[c].line : [], 3)); };

    // ---- lights: one point per barn. Bigger barns are a little brighter.
    const B = opt.barns.filter((b) => b.lat && b.lng && !/^(AK|HI)$/.test(b.state)), ids = {}, N = B.length;
    const pos = new Float32Array(N * 3), sz = new Float32Array(N), day = new Float32Array(N), sel = new Float32Array(N), ph = new Float32Array(N), delay = new Float32Array(N);
    B.forEach((b, i) => { const q = proj(b.lat, b.lng); b._i = undefined; ids[b.id] = i; pos.set([q[0], .06, q[1]], i * 3); sz[i] = .75 + Math.min(1, (b.size || 400) / 2400) * .8; day[i] = b.saleDay == null ? -1 : +b.saleDay; ph[i] = rnd(); delay[i] = clamp(.12 + Math.hypot(q[0] - 4, q[1]) / 62 * .7 + rnd() * .14); });
    const lg = new T.BufferGeometry(); [['position', pos, 3], ['sz', sz, 1], ['day', day, 1], ['sel', sel, 1], ['ph', ph, 1], ['delay', delay, 1]].forEach(([k, a, c]) => lg.setAttribute(k, new T.BufferAttribute(a, c)));
    const U = { s: { value: 0 }, px: { value: 1 }, on: { value: 0 }, dim: { value: 0 }, week: { value: 0 }, one: { value: 0 }, wide: { value: 1 }, calm: { value: 0 } };
    const light = new T.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending, uniforms: U,
      vertexShader: `attribute float sz,day,sel,ph,delay; uniform float s,px,on,dim,week,one,wide,calm; varying float a; varying float k; varying float big;
        void main(){ vec4 q=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*q; float d=-q.z; float up=smoothstep(delay,delay+.12,on); float flash=up*(1.-smoothstep(delay+.12,delay+.4,on));
          float tw=.9+.1*sin(s*(1.1+ph)+ph*40.); float pick=mix(1.,mix(.22,1.35,sel),dim); float t=mod(s*.55,7.); float w=day<0.?.15:1.-smoothstep(0.,.95,min(abs(t-day-.5),7.-abs(t-day-.5))); pick*=mix(1.,mix(1.,.28+1.7*w,sel),week);
          big=step(1.5,sel)*one; a=up*tw*pick*(1.-.42*calm)*(1.+flash*1.4)*mix(1.,1.5,big); k=ph;
          float r=(sz*(1.+.35*flash)*(1.+big*2.4)*mix(1.,1.+w*.7,week*sel))*mix(430.,1500.,wide)/d; gl_PointSize=clamp(r,9.,big>.5?200.:66.)*px; }`,
      fragmentShader: `varying float a,k,big; void main(){ vec2 p=gl_PointCoord-.5; float r=length(p)*2.; if(r>1.) discard; float core=1.-smoothstep(.05,.2,r); float halo=pow(1.-r,2.4)*.62+pow(1.-r,1.3)*.09; vec3 c=mix(vec3(1.,.60,.24),vec3(1.,.74,.40),k); c=mix(c,vec3(1.,.95,.84),core); gl_FragColor=vec4(c*(core+halo)*a,1.); }` });
    const pts = new T.Points(lg, light); pts.frustumCulled = false; pts.renderOrder = 5; S.add(pts);
    // ---- light columns, rings and haul arcs
    const beamG = new T.PlaneGeometry(1, 1); beamG.translate(0, .5, 0); const beamM = new T.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { o: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){ u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 u; uniform float o; void main(){ float x=1.-abs(u.x-.5)*2.; float k=pow(x,3.)*pow(1.-u.y,1.7); gl_FragColor=vec4(vec3(1.,.72,.38)*k*o,1.); }' });
    const beam = new T.Mesh(beamG, beamM); beam.renderOrder = 6; beam.visible = false; S.add(beam);
    const rings = Array.from({ length: 22 }, () => { const m = new T.Mesh(new T.RingGeometry(.965, 1, 96), new T.MeshBasicMaterial({ color: 0xffb45a, transparent: true, opacity: 0, side: T.DoubleSide, depthWrite: false, depthTest: false, blending: T.AdditiveBlending })); m.rotation.x = -Math.PI / 2; m.renderOrder = 4; m.visible = false; S.add(m); return m; });
    const arcs = new T.Group(); S.add(arcs);
    const AU = { s: U.s, o: { value: 0 } }, arcM = new T.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending, uniforms: AU, vertexShader: 'attribute float t; attribute float g; varying float u,q; void main(){ u=t; q=g; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying float u,q; uniform float s,o; void main(){ float h=fract(s*.16+q); float d=h-u; float tail=d>0.?exp(-d*7.):0.; gl_FragColor=vec4(vec3(1.,.70,.34)*(.16+tail*1.3)*o,1.); }' });
    function tube(a, b, g, hgt, w) { // a flat ribbon arc from a to b
      const M = 40, P = [], I = [], TT = [], GG = [], dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1, nx = -dz / l * w, nz = dx / l * w;
      for (let i = 0; i <= M; i++) { const t = i / M, y = .06 + Math.sin(Math.PI * t) * hgt; P.push(a[0] + dx * t + nx, y, a[2] + dz * t + nz, a[0] + dx * t - nx, y, a[2] + dz * t - nz); TT.push(t, t); GG.push(g, g); if (i < M) { const k = i * 2; I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } }
      const G2 = new T.BufferGeometry(); G2.setAttribute('position', new T.Float32BufferAttribute(P, 3)); G2.setAttribute('t', new T.Float32BufferAttribute(TT, 1)); G2.setAttribute('g', new T.Float32BufferAttribute(GG, 1)); G2.setIndex(I); const m = new T.Mesh(G2, arcM); m.material.side = T.DoubleSide; m.frustumCulled = false; m.renderOrder = 3; return m;
    }

    // ---- camera: looks at a point on the ground from a distance and a tilt
    let W = 1, H = 1, box = { x: 0, y: 0, w: 1, h: 1 }, now = null, from = null, to = null, mv = 1, dur = 2, view = { k: 'us' }, born = null, ringAt = [], hoverC = null, last = 0;
    const fit = (w, d, tilt) => { // distance so a w-by-d patch of ground fits the open area
      const vf = cam.fov * R, fx = box.w / W, fy = box.h / H, th = Math.tan(vf / 2) * 2, need = Math.max(w / (th * (W / H) * fx), d * Math.sin(tilt) / (th * fy)); return need + d * Math.cos(tilt) * .5; };
    const pose = (v) => {
      const st = states[v.state], bi = ids[v.barn];
      if (v.k === 'barn' && bi != null) return { x: pos[bi * 3], z: pos[bi * 3 + 2], d: 7.5, tilt: 34 * R, yaw: .35 };
      if (/^(state|near|haul|week|alerts|compare)$/.test(v.k) && st) { const tilt = { state: 52, near: 44, haul: 36, week: 56, alerts: 48, compare: 42 }[v.k] * R, yaw = { state: 0, near: .22, haul: -.34, week: 0, alerts: .16, compare: -.18 }[v.k]; return { x: st.c[0], z: st.c[1], d: fit(Math.max(st.w, 5) * 1.12, Math.max(st.h, 5) * 1.12, tilt), tilt, yaw }; }
      if (v.k === 'quiet') return { x: -4, z: 4, d: 46, tilt: 26 * R, yaw: -.3 };
      const flat = box.w / box.h > 1.1; return { x: 0, z: flat ? 1.5 : 0, d: fit(95, 61, (flat ? 54 : 66) * R) * (W < 700 ? 1.1 : flat ? .86 : 1.05), tilt: (flat ? 54 : 66) * R, yaw: 0 };
    };
    function select(v) {
      const st = v.state, bi = ids[v.barn]; for (let i = 0; i < N; i++) sel[i] = v.k === 'barn' ? (i === bi ? 2 : B[i].state === st ? .75 : 0) : B[i].state === st ? 1 : 0; lg.attributes.sel.needsUpdate = true;
      const mine = []; B.forEach((b, i) => { if (b.state === st) mine.push(i); }); ringAt = [];
      while (arcs.children.length) { const c = arcs.children.pop(); c.geometry.dispose(); }
      if (v.k === 'alerts') ringAt = mine.filter((_, i) => i % Math.ceil(mine.length / 16) === 0).map((i) => ({ i, r: 1.5, sp: .32, o: ph[i] }));
      if (v.k === 'barn' && bi != null) ringAt = [0, .5].map((o) => ({ i: bi, r: 1.5, sp: .28, o }));
      if ((v.k === 'near' || v.k === 'haul' || v.k === 'compare') && states[st]) {
        const c = states[st].c, hub = mine.slice().sort((a, b) => Math.hypot(pos[a * 3] - c[0], pos[a * 3 + 2] - c[1]) - Math.hypot(pos[b * 3] - c[0], pos[b * 3 + 2] - c[1]))[0];
        if (hub != null && v.k === 'near') ringAt = [0, .25, .5, .75].map((o) => ({ i: hub, r: Math.max(4, Math.min(states[st].w, states[st].h) * .62), sp: .14, o }));
        if (hub != null && v.k !== 'near') { const h = [pos[hub * 3], .06, pos[hub * 3 + 2]], w = clamp(states[st].w * .0035, .015, .045), list = mine.filter((i) => i !== hub), step = Math.ceil(list.length / (v.k === 'haul' ? 14 : 4)); list.forEach((i, q) => { if (q % step) return; const e = [pos[i * 3], .06, pos[i * 3 + 2]], L = Math.hypot(e[0] - h[0], e[2] - h[2]); arcs.add(tube(h, e, ph[i], L * .26 + .15, w)); }); }
      }
      beam.visible = v.k === 'barn' && bi != null; if (beam.visible) beam.position.set(pos[bi * 3], .05, pos[bi * 3 + 2]);
      outline(st && v.k !== 'us' && v.k !== 'quiet' ? st : null);
    }
    const V3 = new T.Vector3(), ray = new T.Raycaster(), plane = new T.Plane(new T.Vector3(0, 1, 0), 0);
    function place(p) {
      const cx = Math.sin(p.yaw) * Math.cos(p.tilt), cz = Math.cos(p.yaw) * Math.cos(p.tilt), cy = Math.sin(p.tilt); cam.position.set(p.x + cx * p.d, cy * p.d, p.z + cz * p.d); cam.up.set(0, 1, 0); cam.lookAt(p.x, 0, p.z);
      cam.setViewOffset(W, H, W / 2 - (box.x + box.w / 2), H / 2 - (box.y + box.h / 2), W, H); cam.updateMatrixWorld();
    }
    const T0 = { dim: 0, week: 0, one: 0, arc: 0, ring: 0, beam: 0, wide: 1, calm: 0 }; const goal = () => ({ dim: /^(us|quiet)$/.test(view.k) ? 0 : 1, week: view.k === 'week' ? 1 : 0, one: view.k === 'barn' ? 1 : 0, arc: view.k === 'haul' || view.k === 'compare' ? 1 : 0, ring: /^(alerts|near|barn)$/.test(view.k) ? 1 : 0, beam: view.k === 'barn' ? 1 : 0, wide: view.k === 'us' ? 1 : view.k === 'quiet' ? .45 : 0, calm: view.k === 'quiet' ? 1 : 0 });
    const cur = Object.assign({}, T0); let slow = 0;

    const m = {
      size(w, h, b) { W = w; H = h; box = b || { x: 0, y: 0, w, h }; cam.aspect = w / h; G.setSize(w, h, false); U.px.value = dpr * clamp(Math.min(w, h * 1.4) / 900, .84, 1.25); cam.updateProjectionMatrix(); if (now) { to = pose(view); if (mv >= 1) now = Object.assign({}, to); } },
      go(v, instant) {
        const again = now && mv < 1 && from && !instant && v.k === view.k && v.state === view.state && v.barn === view.barn; view = v; to = pose(v); if (again) return; const first = !now; from = now ? Object.assign({}, now) : null; select(v);
        if (instant || first) { now = Object.assign({}, to); mv = 1; Object.assign(cur, goal()); if (instant) U.on.value = 2; return; }
        const far = Math.hypot(to.x - from.x, to.z - from.z), zoom = Math.abs(Math.log(to.d / from.d)); if (far < .01 && zoom < .01 && Math.abs(to.tilt - from.tilt) < .01) { mv = 1; return; }
        dur = clamp(1.1 + far / 38 + zoom * .35, 1.2, 2.8); mv = 0; from.far = far;
      },
      frame(s, dt, scroll) {
        if (gone) return; if (born == null) born = s; last = s; dt = clamp(dt || 0, 0, .06);
        if (dt > .045) slow++; else if (slow > 0) slow -= .5; if (slow > 40 && dpr > 1) { dpr = 1; slow = -1e9; G.setPixelRatio(1); m.size(W, H, box); }
        if (!now) m.go(view, false); if (U.on.value < 1.8) U.on.value += dt / 2.6;
        if (mv < 1 && from) { mv = Math.min(1, mv + dt / dur); const e = smooth(smooth(mv) * .5 + mv * .5), up = Math.sin(e * Math.PI) * Math.min(26, from.far * .34); ['x', 'z', 'tilt', 'yaw'].forEach((k) => { now[k] = mix(from[k], to[k], e); }); now.d = Math.exp(mix(Math.log(from.d), Math.log(to.d), e)) + up; }
        const g = goal(), q = 1 - Math.exp(-dt * 3.2); Object.keys(cur).forEach((k) => { cur[k] += (g[k] - cur[k]) * q; });
        U.s.value = s; U.dim.value = cur.dim; U.week.value = cur.week; U.one.value = cur.one; U.wide.value = cur.wide; U.calm.value = cur.calm; AU.o.value = cur.arc; beamM.uniforms.o.value = cur.beam * (.75 + .08 * Math.sin(s * 1.7));
        const a = s - born, still = opt.still ? 0 : 1, p = Object.assign({}, now), sway = clamp(now.d / 60, .12, 1); p.yaw += Math.sin(a * .13) * .05 * still + (view.k === 'quiet' ? Math.sin(a * .05) * .2 : 0) * still; p.x += Math.sin(a * .11) * .9 * sway * still; p.d *= 1 + .02 * Math.sin(a * .17) * still - .12 * clamp(scroll || 0); p.tilt = clamp(p.tilt - .16 * clamp(scroll || 0), .2, 1.5); place(p);
        Object.values(states).forEach((st) => { const on = st.code === hoverC ? 1 : view.state === st.code && cur.dim > .02 && !/^(us|quiet)$/.test(view.k) ? .5 : 0; st.hot += (on - st.hot) * (1 - Math.exp(-dt * 9)); st.mats.uniforms.hot.value = st.hot; st.mats.uniforms.low.value = cur.dim * (st.code === view.state ? 0 : 1); st.mats.uniforms.eye.value.copy(cam.position); });
        if (hoverC) outline(hoverC); else outline(view.state && !/^(us|quiet)$/.test(view.k) ? view.state : null); hot.material.opacity = hotCode ? .95 : 0; border.material.opacity = mix(.34, .22, cur.dim);
        rings.forEach((r, i) => { const t = ringAt[i]; r.visible = !!t && cur.ring > .02; if (!r.visible) return; const u = (s * t.sp + t.o) % 1; r.position.set(pos[t.i * 3], .05, pos[t.i * 3 + 2]); r.scale.setScalar(.05 + u * t.r); r.material.opacity = Math.sin(Math.PI * Math.min(1, u * 1.05)) * .6 * cur.ring; });
        if (beam.visible) { beam.scale.set(.5, 3.4, 1); beam.rotation.y = p.yaw; }
        G.render(S, cam);
      },
      ground(x, y) { ray.setFromCamera({ x: x / W * 2 - 1, y: 1 - y / H * 2 }, cam); return ray.ray.intersectPlane(plane, V3) ? [V3.x, V3.z] : null; },
      pick(x, y) {
        let best = null, bd = 26; if (view.k !== 'us') for (let i = 0; i < N; i++) { V3.set(pos[i * 3], .06, pos[i * 3 + 2]).project(cam); const d = Math.hypot((V3.x + 1) / 2 * W - x, (1 - V3.y) / 2 * H - y); if (d < bd) { bd = d; best = B[i]; } }
        const g = m.ground(x, y); let code = null; if (g) for (const st of Object.values(states)) { if (g[0] < st.min[0] - 3 || g[0] > st.max[0] + 3 || g[1] < st.min[1] - 3 || g[1] > st.max[1] + 3) continue; if (st.rings.some((r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > g[1]) !== (r[j][1] > g[1]) && g[0] < (r[j][0] - r[i][0]) * (g[1] - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; })) { code = st.code; break; } }
        return code || best ? { state: code && window.BR.STATES[code] ? code : best ? best.state : null, barn: best ? best.id : null } : null;
      },
      hover(c) { hoverC = c && states[c] ? c : null; },
      project(lat, lng) { const q = proj(lat, lng); V3.set(q[0], .06, q[1]).project(cam); const x = (V3.x + 1) / 2 * W, y = (1 - V3.y) / 2 * H; return { x, y, on: V3.z < 1 && x > 0 && x < W && y > 0 && y < H }; },
      end() { S.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); G.dispose(); }
    };
    return m;
  }
  window.NightMap = { create, proj };
})();
