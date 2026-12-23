/* TNT RUN 3D: 3 stacked tile layers, tiles crumble after you step on them, jump/run, sweepers + pillars, bots, last one standing wins.
   Own scene on the shared renderer; canvas is always 16:9 (letterboxed, never stretched). Instanced tiles + merged robots = ~30 draw calls. */
(function (g) {
  const BH = g.BH, T = g.THREE, S = BH.scene, G = BH.game, SV = BH.save, UI = BH.ui, A = () => BH.audio.sfx, CFG = BH.CONFIG, I = (k, c) => BH.icons.html(k, c);
  const LAY = [{ w: 9, h: 6, y: 0, c: [0x7be08a, 0x5fc972] }, { w: 11, h: 7, y: -1.7, c: [0xffd36a, 0xffb94d] }, { w: 13, h: 8, y: -3.4, c: [0x8ecbff, 0x6aa9f2] }];
  let ASPECT = 16 / 9; const GR = 18, PI = Math.PI, ELEV = 50 * PI / 180;
  let fi = 17, pnow = 0, root = null, W3 = null, raf = 0, cv = null, vw = 0, vh = 0, pr = 1, ft = 16, lastPr = 0, paused = false, joy = null, keys = {}, jumpReq = 0;
  const $ = (s) => root.querySelector(s);
  const tmpM = new T.Matrix4(), tmpC = new T.Color();

  /* ---------- DOM ---------- */
  function dom() {
    if (root) return; root = document.createElement('div'); root.id = 'tnt3d'; root.hidden = true;
    root.innerHTML = `<div class="tn-top"><button class="btn grey sm" data-t="exit">${I('back')}Exit</button><div class="chip tn-time" id="tn-time">0:00</div><div class="chip tn-alive" id="tn-alive"></div><button class="ibtn" data-t="pause" aria-label="Pause">${I('pause')}</button></div>
      <div class="tn-badge" id="tn-badge"></div><div class="tn-msg" id="tn-msg"></div><div class="tn-rot" id="tn-rot">Turn your phone sideways for a bigger view</div>
      <div class="tn-stick" id="tn-stick"><i></i></div><button class="tn-jump" id="tn-jump" aria-label="Jump">JUMP</button>
      <div class="tn-panel" id="tn-panel"></div>`;
    document.body.appendChild(root);
    BH.fastTap(root, act);
    const jb = $('#tn-jump'); jb.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); jumpReq = 0.18; });
    root.addEventListener('pointerdown', (e) => { if (e.target.closest('button') || !W3 || W3.phase === 'end') return; const r = $('#tn-stick'); joy = { id: e.pointerId, x0: e.clientX, y0: e.clientY, dx: 0, dy: 0 }; r.style.display = 'block'; r.style.left = e.clientX + 'px'; r.style.top = e.clientY + 'px'; $('#tn-stick i').style.transform = 'translate(0,0)'; });
    addEventListener('pointermove', (e) => { if (!joy || e.pointerId !== joy.id) return; let dx = e.clientX - joy.x0, dy = e.clientY - joy.y0; const l = Math.hypot(dx, dy), m = 46; if (l > m) { dx *= m / l; dy *= m / l; } joy.dx = dx / m; joy.dy = dy / m; $('#tn-stick i').style.transform = `translate(${dx}px,${dy}px)`; });
    const up = (e) => { if (joy && e.pointerId === joy.id) { joy = null; $('#tn-stick').style.display = 'none'; } }; addEventListener('pointerup', up); addEventListener('pointercancel', up);
    addEventListener('keydown', (e) => { if (!W3) return; const c = e.code; if (c === 'Space') { e.preventDefault(); jumpReq = 0.18; } else if (c === 'Escape' || c === 'KeyP') { act(paused ? 'resume' : 'pause'); } else if (/^(Arrow|Key[WASD])/.test(c)) { e.preventDefault(); keys[c] = 1; } });
    addEventListener('keyup', (e) => { delete keys[e.code]; });
    addEventListener('resize', () => { if (W3) setTimeout(layout, 30); }); addEventListener('orientationchange', () => { if (W3) setTimeout(layout, 200); });
    document.addEventListener('visibilitychange', () => { if (document.hidden && W3 && W3.phase === 'play') act('pause'); });
  }
  function panel(html) { const p = $('#tn-panel'); p.innerHTML = html; p.style.display = html ? 'flex' : 'none'; }
  function msg(t, ms) { const m = $('#tn-msg'); m.textContent = t; m.style.opacity = t ? 1 : 0; if (ms) setTimeout(() => { if (m.textContent === t) m.style.opacity = 0; }, ms); }
  const PK = (f) => { try { window.Poki && window.Poki[f](); } catch (e) { } };
  function act(a) {
    if (a === 'exit') return close(true);
    if (a === 'pause') { if (!W3 || W3.phase !== 'play') return; PK('stop'); paused = true; panel(`<div class="banner" style="font-size:30px">Paused</div><div class="row2"><button class="btn green" data-t="resume">${I('play')}Resume</button><button class="btn grey sm" data-t="exit">${I('home')}Exit</button></div>`); return; }
    if (a === 'resume') { const go = () => { paused = false; panel(''); last = performance.now(); }; if (window.Poki) window.Poki.commercialBreak().then((ok) => { if (ok) go(); }); else go(); return; }
    if (a.slice(0, 5) === 'start') { const again = W3 && W3.phase === 'end', n = +a.slice(6); if (again && window.Poki) { window.Poki.commercialBreak().then((ok) => { if (ok) start(n); }); return; } return start(n); }
    if (a === 'players') return menu();
  }
  function menu() { PK('stop'); stopLoop(); disposeWorld(); W3 = null; root.querySelector('.tn-top').style.visibility = 'hidden'; msg(''); const c = cv.getContext ? null : null;
    panel(`<div class="banner" style="font-size:32px">${I('cup', 'cupi')}TNT Run</div><div class="tag" style="font-size:14px;max-width:290px">Tiles crumble after you step on them. Keep moving, jump the gaps, dodge the sweepers. Last one standing wins!</div><div class="row2"><button class="btn blue sm" data-t="start:3">3 players</button><button class="btn green sm" data-t="start:4">4 players</button><button class="btn orange sm" data-t="start:5">5 players</button></div><button class="btn grey sm" data-t="exit">${I('home')}Home</button>`); }

  /* ---------- layout: canvas is ALWAYS 16:9 ---------- */
  function layout() {
    vw = innerWidth; vh = innerHeight; let w, h, x, y; const portrait = vh > vw;
    w = vw; h = vh; x = 0; y = 0; ASPECT = vw / vh;
    const s = cv.style; s.position = 'absolute'; s.left = x + 'px'; s.top = y + 'px'; s.width = w + 'px'; s.height = h + 'px'; s.inset = 'auto'; s.left = x + 'px'; s.top = y + 'px';
    root.classList.toggle('portrait', portrait); $('#tn-rot').style.display = portrait ? 'block' : 'none'; $('#tn-rot').style.top = (vh - 200) + 'px';
    S.resize(w, h, pr); cv._w = w; cv._h = h;
  }

  /* ---------- merged robot (few draw calls) ---------- */
  function robot(rb) {
    const r = S.makeRobot(rb.spec); r.group.updateMatrixWorld(true); const by = new Map(), olds = [];
    r.group.traverse((o) => { if (!o.isMesh) return; let gm = o.geometry.clone(); gm.applyMatrix4(o.matrixWorld); if (gm.index) { const n = gm.toNonIndexed(); gm.dispose(); gm = n; } gm.deleteAttribute('uv'); if (!by.has(o.material)) by.set(o.material, []); by.get(o.material).push(gm); olds.push(o.geometry); });
    const grp = new T.Group(), geos = []; by.forEach((arr, mat) => { const m = T.mergeGeometries(arr); arr.forEach((x) => x.dispose()); if (m) { geos.push(m); mat.depthTest = false; const mm = new T.Mesh(m, mat); mm.renderOrder = 5; grp.add(mm); } });
    olds.forEach((x) => x.dispose()); const mats = [...by.keys()]; return { group: grp, dispose() { geos.forEach((x) => x.dispose()); mats.forEach((m) => m.dispose()); } };
  }

  /* ---------- world ---------- */
  const tileXZ = (L, i) => [(i % L.w) - (L.w - 1) / 2, ((i / L.w) | 0) - (L.h - 1) / 2];
  function tileIdx(L, x, z) { const i = Math.round(x + (L.w - 1) / 2), j = Math.round(z + (L.h - 1) / 2); return i < 0 || j < 0 || i >= L.w || j >= L.h ? -1 : j * L.w + i; }
  /* one layer at a time: the camera frames the layer you stand on (steeper from above on the top layer, lower and closer below) */
  const ELEVS = [75, 62, 52].map((d) => d * PI / 180);
  function fitLayer(k, E) {
    const L = LAY[k], uy = Math.cos(E), uz = -Math.sin(E); let mnR = 1e9, mxR = -1e9, mnU = 1e9, mxU = -1e9;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const hh of [0, 1.4]) { const px = sx * L.w / 2, pz = sz * L.h / 2, u = uy * (L.y + hh) + uz * pz; mnR = Math.min(mnR, px); mxR = Math.max(mxR, px); mnU = Math.min(mnU, u); mxU = Math.max(mxU, u); }
    mnR -= 0.35; mxR += 0.35; mnU -= 0.35; mxU += 0.35; let cw = mxR - mnR, ch = mxU - mnU; if (cw / ch < ASPECT) cw = ch * ASPECT; else ch = cw / ASPECT; return { cR: (mnR + mxR) / 2, cU: (mnU + mxU) / 2, cw, ch };
  }
  function applyView(cam, E, f) { cam.position.set(0, Math.sin(E) * 60, Math.cos(E) * 60); cam.lookAt(0, 0, 0); cam.left = f.cR - f.cw / 2; cam.right = f.cR + f.cw / 2; cam.bottom = f.cU - f.ch / 2; cam.top = f.cU + f.ch / 2; cam.updateProjectionMatrix(); }
  function updateView(dt) {
    const Wd = W3, me = Wd.players[0]; let vk = Wd.vk;
    if (me.alive) vk = me.layer; else { const o = Wd.players.find((q) => q.alive); if (o) vk = o.layer; }
    if (vk !== Wd.vk) { const down = vk > Wd.vk; Wd.vk = vk; if (Wd.phase === 'play') { msg('Layer ' + (vk + 1), 1100); if (down && me.alive) A().deny(); } }
    const E1 = ELEVS[vk], f1 = fitLayer(vk, E1), a = 1 - Math.exp(-dt * 4.5), v = Wd.view; v.E += (E1 - v.E) * a; for (const k of ['cR', 'cU', 'cw', 'ch']) v.f[k] += (f1[k] - v.f[k]) * a; applyView(Wd.cam, v.E, v.f);
    Wd.layers.forEach((lay, k) => { lay.im.visible = k >= vk; lay.mat.color.setScalar(k === vk ? 1 : 0.5); });
    for (const q of Wd.pillars) q.m.visible = !q.dead && q.k >= vk; for (const sw of Wd.sweepers) sw.arm.visible = sw.hub.visible = sw.k >= vk;
    for (const p of Wd.players) if (p.alive) { const vis = p.layer >= vk; p.grp.visible = vis; p.rg.visible = vis; if (p.arrow) p.arrow.visible = vis && p.alive; }
  }
  function badge() {
    const el = $('#tn-badge'); if (!el) return; let h = ''; for (let k = 0; k < 3; k++) { let dots = ''; for (const p of W3.players) if (p.alive && p.layer === k) dots += `<u class="${p.me ? 'me' : ''}" style="background:#${p.rg.material.color.getHexString()}"></u>`; h += `<div class="bd${W3.vk === k ? ' on' : ''}" style="--lc:#${LAY[k].c[0].toString(16).padStart(6, '0')}"><b>${k + 1}</b>${dots}</div>`; } if (el._h !== h) { el._h = h; el.innerHTML = h; }
  }
  function build(n) {
    const scene = new T.Scene(); scene.background = new T.Color(0x86d4ff); scene.add(new T.HemisphereLight(0xe6f6ff, 0x7aa684, 1.5)); const sun = new T.DirectionalLight(0xffffff, 1.7); sun.position.set(-4, 10, 7); scene.add(sun);
    const cam = new T.OrthographicCamera(-1, 1, 1, -1, 1, 140), f0 = fitLayer(0, ELEVS[0]); applyView(cam, ELEVS[0], f0);
    const W = { scene, cam, vk: 0, view: { E: ELEVS[0], f: f0 }, layers: [], players: [], pillars: [], sweepers: [], geos: [], mats: [], t: 0, phase: 'count', cd: 3.2, next: 0, crumbleT: 0, alive: n, n, endT: 0 };
    const tg = new T.RoundedBoxGeometry(0.96, 0.34, 0.96, 1, 0.07); tg.translate(0, -0.17, 0); W.geos.push(tg); const tm0 = new T.MeshLambertMaterial({ color: 0xffffff });
    LAY.forEach((L, k) => { const N = L.w * L.h, tm = tm0.clone(), im = new T.InstancedMesh(tg, tm, N); W.mats.push(tm); im.instanceMatrix.setUsage(T.DynamicDrawUsage); const st = new Uint8Array(N), tt = new Float32Array(N), fo = new Float32Array(N);
      const lay = { L, im, mat: tm, st, tt, fo, dirty: true, base: [new T.Color(L.c[0]), new T.Color(L.c[1])] };
      for (let i = 0; i < N; i++) { const [x, z] = tileXZ(L, i); tmpM.makeScale(1, 1, 1); tmpM.setPosition(x, L.y, z); im.setMatrixAt(i, tmpM); im.setColorAt(i, lay.base[((i % L.w) + ((i / L.w) | 0)) & 1]); }
      im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; im.frustumCulled = false; scene.add(im); W.layers.push(lay); });
    // obstacles: pillars + sweepers on lower layers
    const pg = new T.CylinderGeometry(0.3, 0.34, 0.95, 10), pm = new T.MeshLambertMaterial({ color: 0xff6b6b }), cg = new T.CylinderGeometry(0.34, 0.34, 0.12, 10), cm = new T.MeshLambertMaterial({ color: 0xffe14a }); W.geos.push(pg, cg); W.mats.push(pm, cm);
    for (const [k, i, j] of [[1, 2, 2], [1, 7, 3], [2, 3, 3], [2, 8, 4], [2, 5, 1], [2, 10, 5]]) { const L = LAY[k], idx = j * L.w + i, [x, z] = tileXZ(L, idx), m = new T.Mesh(pg, pm), cap = new T.Mesh(cg, cm); m.position.set(x, L.y + 0.475, z); cap.position.set(0, 0.5, 0); m.add(cap); scene.add(m); W.pillars.push({ m, k, idx, x, z, r: 0.62 }); }
    const sg = new T.BoxGeometry(1, 0.3, 0.26), sm = new T.MeshLambertMaterial({ color: 0xb06bff }), hg = new T.CylinderGeometry(0.28, 0.32, 0.5, 12), hm = new T.MeshLambertMaterial({ color: 0xffe14a }); W.geos.push(sg, hg); W.mats.push(sm, hm);
    for (const [k, len, sp] of [[2, 4.6, 1.25], [1, 3.6, -1.6]]) { const L = LAY[k], arm = new T.Mesh(sg, sm), hub = new T.Mesh(hg, hm); arm.scale.x = len * 2; hub.position.set(0, L.y + 0.25, 0); arm.position.set(0, L.y + 0.4, 0); scene.add(arm, hub); W.sweepers.push({ arm, hub, k, len, sp, a: Math.random() * 6 }); }
    // players
    const ring = new T.CircleGeometry(0.42, 16); ring.rotateX(-PI / 2); W.geos.push(ring); const arrowG = new T.ConeGeometry(0.2, 0.36, 4); arrowG.rotateX(PI); W.geos.push(arrowG); const arrowM = new T.MeshBasicMaterial({ color: 0xffe14a, depthTest: false }); W.mats.push(arrowM);
    const mine = BH.robots.get(SV.d.equip.robot), others = BH.robots.list.filter((r) => r.id !== mine.id).sort(() => Math.random() - 0.5), ringCols = [0xffffff, 0xff6b6b, 0x6bd0ff, 0xb6ff5a, 0xff9ee8];
    for (let i = 0; i < n; i++) { const rb = i ? others[i - 1] : mine, r = robot(rb), grp = new T.Group(), inner = new T.Group(); inner.add(r.group); r.group.scale.setScalar(0.92); grp.add(inner);
      const rm = new T.MeshBasicMaterial({ color: ringCols[i], transparent: true, opacity: 0.75, depthWrite: false, depthTest: false }); W.mats.push(rm); const rg = new T.Mesh(ring, rm); rg.renderOrder = 4; rg.position.y = 0.02; scene.add(rg); scene.add(grp);
      let arrow = null; if (!i) { arrow = new T.Mesh(arrowG, arrowM); arrow.renderOrder = 6; scene.add(arrow); }
      const px = -3 + (6 / Math.max(1, n - 1)) * i, pz = (i % 2 ? 1 : -1) * 0.9; W.players.push({ me: !i, name: i ? rb.name : 'You', grp, inner, rg, arrow, r, x: px, y: 0, z: pz, vx: 0, vz: 0, vy: 0, layer: 0, grounded: true, alive: true, place: 0, face: 0, speed: i ? 2.0 + Math.random() * 0.35 : 3.3, ai: { t: 0, dx: 0, dz: 0, jump: false }, bob: 0, jt: 0 }); }
    return W;
  }
  function disposeWorld() { if (!W3) return; W3.players.forEach((p) => p.r.dispose()); W3.geos.forEach((x) => x.dispose()); W3.mats.forEach((x) => x.dispose()); W3.layers.forEach((l) => l.im.dispose && l.im.dispose()); W3.scene.clear(); }

  /* ---------- simulation ---------- */
  function breakTime() { return Math.max(0.4, 0.95 - W3.t * 0.006); }
  function stepTile(lay, i) { if (lay.st[i] === 0) { lay.st[i] = 1; lay.tt[i] = breakTime(); lay.dirty = true; } }
  function solidAt(k, x, z) { const lay = W3.layers[k], i = tileIdx(lay.L, x, z); return i >= 0 && lay.st[i] < 2 ? lay.st[i] === 0 ? 2 : 1 : 0; }
  function updateTiles(dt) {
    for (const lay of W3.layers) { const L = lay.L, N = L.w * L.h; let any = lay.dirty; const base = lay.base;
      for (let i = 0; i < N; i++) { const s = lay.st[i]; if (s === 0 || s === 3) continue; any = true; const [x, z] = tileXZ(L, i);
        if (s === 1) { lay.tt[i] -= dt; const k = 1 - Math.max(0, lay.tt[i]) / breakTime(), sh = Math.sin(W3.t * 60) * 0.025 * k; tmpM.makeScale(1, 1, 1); tmpM.setPosition(x + sh, L.y - 0.03 * k, z); lay.im.setMatrixAt(i, tmpM); tmpC.copy(base[((i % L.w) + ((i / L.w) | 0)) & 1]).lerp(new T.Color(0xff5a48), Math.min(1, k * 1.2)); lay.im.setColorAt(i, tmpC); if (lay.tt[i] <= 0) { lay.st[i] = 2; lay.fo[i] = 0; lay.tt[i] = 0; const pl = W3.pillars.find((q) => q.k === W3.layers.indexOf(lay) && q.idx === i); if (pl) pl.dead = true; } }
        else if (s === 2) { lay.tt[i] += dt; lay.fo[i] -= dt * (3 + lay.tt[i] * 14); const sc = Math.max(0.01, 1 - lay.tt[i] * 1.5); tmpM.makeScale(sc, sc, sc); tmpM.setPosition(x, L.y + lay.fo[i], z); lay.im.setMatrixAt(i, tmpM); if (lay.tt[i] > 0.7) { lay.st[i] = 3; tmpM.makeScale(0.0001, 0.0001, 0.0001); tmpM.setPosition(x, -50, z); lay.im.setMatrixAt(i, tmpM); } } }
      if (any) { lay.im.instanceMatrix.needsUpdate = true; lay.im.instanceColor.needsUpdate = true; lay.dirty = false; } }
  }
  function aiDecide(p, dt) {
    const a = p.ai; a.t -= dt; if (a.t > 0) return; a.t = 0.16 + Math.random() * 0.14; a.jump = false; const k = p.layer, L = LAY[k]; let best = -1e9, bx = a.dx, bz = a.dz;
    const rnd = Math.random() < 0.07;
    for (let s = 0; s < 14; s++) { const an = s / 14 * PI * 2, dx = Math.sin(an), dz = Math.cos(an); let sc = 0;
      const s1 = solidAt(k, p.x + dx * 0.9, p.z + dz * 0.9), s2 = solidAt(k, p.x + dx * 1.7, p.z + dz * 1.7), s3 = solidAt(k, p.x + dx * 2.6, p.z + dz * 2.6); sc += s1 === 2 ? 2 : s1 === 1 ? -1.2 : -3; sc += s2 === 2 ? 1 : s2 === 1 ? -0.5 : -1.2; sc += s3 === 2 ? 0.5 : 0;
      sc -= 0.12 * Math.hypot(p.x + dx * 2, p.z + dz * 2) * (k === 0 ? 1 : 0.6); sc += (dx * a.dx + dz * a.dz) * 0.6 + (rnd ? Math.random() * 6 : Math.random() * 0.9);
      for (const q of W3.players) if (q !== p && q.alive && Math.abs(q.y - p.y) < 1 && Math.hypot(q.x - (p.x + dx), q.z - (p.z + dz)) < 0.8) sc -= 0.8;
      for (const sw of W3.sweepers) if (sw.k === k) { const ax = Math.cos(sw.a), az = Math.sin(sw.a); const along = (p.x + dx) * ax + (p.z + dz) * az, perp = Math.abs(-(p.x + dx) * az + (p.z + dz) * ax); if (perp < 0.9 && Math.abs(along) < sw.len) sc -= 1.2; }
      if (sc > best) { best = sc; bx = dx; bz = dz; if (s1 === 0 && s2 === 2 && Math.random() < 0.85) a.jump = true; else a.jump = false; } }
    a.dx = bx; a.dz = bz;
  }
  function step(dt) {
    const Wd = W3; Wd.t += dt;
    if (Wd.phase === 'count') { Wd.cd -= dt; const n = Math.ceil(Wd.cd); const m = $('#tn-msg'); if (Wd.cd > 0) { if (m.textContent !== '' + n) { m.textContent = '' + n; m.style.opacity = 1; A().tap(); } } else { Wd.phase = 'play'; PK('start'); Wd.t = 0; msg('GO!', 700); A().whoosh(); } }
    const play = Wd.phase === 'play';
    if (play) { Wd.crumbleT += dt; if (Wd.t > 18) { Wd.next -= dt; if (Wd.next <= 0) { Wd.next = Math.max(0.22, 1.1 - (Wd.t - 18) * 0.018); const k = (Math.random() * 3) | 0, lay = Wd.layers[k], i = (Math.random() * lay.st.length) | 0; if (lay.st[i] === 0) { lay.st[i] = 1; lay.tt[i] = 0.5; lay.dirty = true; } } } }
    for (const sw of Wd.sweepers) { sw.a += sw.sp * dt; const L = LAY[sw.k], ax = Math.cos(sw.a), az = Math.sin(sw.a); sw.arm.rotation.y = -sw.a; }
    let input = { x: 0, z: 0, m: 0 }; const me = Wd.players[0];
    if (me.alive && play) { let kx = (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0), kz = (keys.ArrowDown || keys.KeyS ? 1 : 0) - (keys.ArrowUp || keys.KeyW ? 1 : 0); if (joy) { const l = Math.hypot(joy.dx, joy.dy); if (l > 0.18) { input.x = joy.dx / l; input.z = joy.dy / l; input.m = Math.min(1, l); } } if ((kx || kz) && !input.m) { const l = Math.hypot(kx, kz); input.x = kx / l; input.z = kz / l; input.m = 1; } }
    if (jumpReq > 0) jumpReq -= dt;
    for (const p of Wd.players) {
      if (!p.alive) { p.vy -= GR * dt; p.y += p.vy * dt; p.grp.position.set(p.x, p.y, p.z); p.rg.visible = false; if (p.y < -16) p.grp.visible = false; continue; }
      let tx = 0, tz = 0, jump = false, spd = p.speed;
      if (play) { if (p.me) { tx = input.x * input.m; tz = input.z * input.m; if (jumpReq > 0 && p.grounded) { jump = true; jumpReq = 0; } } else { aiDecide(p, dt); tx = p.ai.dx; tz = p.ai.dz; if (p.ai.jump && p.grounded) { jump = true; p.ai.jump = false; } } }
      const acc = Math.min(1, dt * (p.grounded ? 13 : 3.5)); p.vx += (tx * spd - p.vx) * acc; p.vz += (tz * spd - p.vz) * acc; p.x += p.vx * dt; p.z += p.vz * dt;
      if (jump) { p.vy = 6.4; p.grounded = false; p.jt = 0.5; if (p.me) A().pop(); }
      // obstacles
      for (const q of Wd.pillars) if (q.m.visible && Math.abs(p.y - LAY[q.k].y) < 0.7) { const dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz); if (d < q.r && d > 0.001) { p.x = q.x + dx / d * q.r; p.z = q.z + dz / d * q.r; } }
      for (const sw of Wd.sweepers) if (Math.abs(p.y - LAY[sw.k].y) < 0.55) { const ax = Math.cos(sw.a), az = Math.sin(sw.a), along = p.x * ax + p.z * az, perp = -p.x * az + p.z * ax; if (Math.abs(along) < sw.len && Math.abs(perp) < 0.5) { const sg = perp >= 0 ? 1 : -1, nx = -az * sg, nz = ax * sg; p.vx = nx * 5.2; p.vz = nz * 5.2; p.vy = 4; p.grounded = false; p.x += nx * 0.35; p.z += nz * 0.35; if (p.me) A().deny(); } }
      for (const q of Wd.players) if (q !== p && q.alive && Math.abs(q.y - p.y) < 0.8) { const dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz); if (d < 0.62 && d > 0.001) { const pu = (0.62 - d) * 0.5; p.x += dx / d * pu; p.z += dz / d * pu; q.x -= dx / d * pu; q.z -= dz / d * pu; } }
      // gravity + landing on the highest solid tile beneath
      p.vy -= GR * dt; const py0 = p.y; p.y += p.vy * dt; let landed = false;
      if (p.vy <= 0) for (let k = 0; k < 3; k++) { const ly = LAY[k].y; if (py0 >= ly - 0.03 && p.y <= ly) { const lay = Wd.layers[k], i = tileIdx(lay.L, p.x, p.z); if (i >= 0 && lay.st[i] < 2) { p.y = ly; p.vy = 0; landed = true; p.layer = k; if (play && lay.st[i] === 0) stepTile(lay, i); break; } } }
      p.grounded = landed; if (!landed && p.vy < -1) { /* falling: pick the layer below for AI */ for (let k = 0; k < 3; k++) if (p.y > LAY[k].y - 0.2) { p.layer = k; break; } }
      if (p.y < -9.5) { p.alive = false; if (Wd.alive <= 1) Wd.winner = Wd.winner || null; p.place = Wd.alive; Wd.alive--; p.vy = Math.min(p.vy, -2); if (p.me) { A().lose(); } }
      p.grp.position.set(p.x, p.y, p.z); const sp2 = Math.hypot(p.vx, p.vz); if (sp2 > 0.4) { const fa = Math.atan2(p.vx, p.vz); let d = fa - p.face; d = Math.atan2(Math.sin(d), Math.cos(d)); p.face += d * Math.min(1, dt * 14); } p.inner.rotation.y = p.face; p.bob += dt * sp2 * 3.2; p.inner.position.y = landed ? Math.abs(Math.sin(p.bob)) * 0.07 * Math.min(1, sp2 / 2) : 0.05; p.inner.scale.set(1, landed ? 1 : 1.1, 1);
      p.rg.position.set(p.x, (landed ? p.y : (function () { for (let k = 0; k < 3; k++) { if (p.y >= LAY[k].y - 0.01 && solidAt(k, p.x, p.z)) return LAY[k].y; } return LAY[2].y; })()) + 0.02, p.z); p.rg.visible = true;
      if (p.arrow) { p.arrow.position.set(p.x, p.y + 1.55 + Math.sin(Wd.t * 5) * 0.08, p.z); }
    }
    if (me.arrow) me.arrow.visible = me.alive;
    updateTiles(dt);
    if (play && Wd.phase === 'play') { if (Wd.alive <= 1 && !Wd.winner) Wd.winner = Wd.players.find((q) => q.alive) || me; if (Wd.alive <= 1 || !me.alive) { if (!Wd.endT) Wd.endT = Wd.t + (me.alive ? 0.7 : 1.4); } if (Wd.endT && Wd.t >= Wd.endT) finish(); }
  }
  function finish() { PK('stop'); const Wd = W3; Wd.phase = 'end'; const me = Wd.players[0]; if (Wd.winner === me) me.place = 1; else if (me.alive) me.place = 1; const pl = me.place || Wd.n, coins = pl === 1 ? 25 : pl === 2 ? 10 : 3, tm = Wd.t | 0; SV.d.coins += coins; SV.persist(); UI.wallet(); if (pl === 1) A().win(); else A().deny(); msg('');
    const ord = pl === 1 ? 'You win!' : 'You came ' + pl + (pl === 2 ? 'nd' : pl === 3 ? 'rd' : 'th'); panel(`<div class="banner" style="font-size:32px">${ord}</div><div class="tag" style="font-size:14px">Survived ${Math.floor(tm / 60)}:${('0' + (tm % 60)).slice(-2)}</div><div class="rew"><span class="chip co">${I('coin', 'sm')}<b>+${coins}</b></span></div><div class="row2"><button class="btn green" data-t="start:${Wd.n}">${I('restart')}Play again</button><button class="btn blue sm" data-t="players">Players</button><button class="btn grey sm" data-t="exit">${I('home')}Home</button></div>`); }

  /* ---------- loop ---------- */
  let last = 0, hudT = 0;
  function loop(now) {
    raf = requestAnimationFrame(loop); if (!W3 || paused) { last = now; return; } const dtr = Math.min(0.066, (now - last) / 1000 || 0.016); last = now; const t0 = performance.now();
    step(dtr); updateView(dtr); S.renderer.render(W3.scene, W3.cam);
    hudT -= dtr; if (hudT <= 0) { hudT = 0.2; badge(); const tt = W3.phase === 'play' ? W3.t | 0 : 0; $('#tn-time').textContent = Math.floor(tt / 60) + ':' + ('0' + (tt % 60)).slice(-2); $('#tn-alive').innerHTML = I('robots', 'xs') + W3.alive + ' / ' + W3.n; }
    ft += (performance.now() - t0 - ft) * 0.05; fi += (Math.min(now - pnow, 100) - fi) * 0.08; pnow = now; if (fi > 25 && pr > 0.4 && now - lastPr > 900) { pr = Math.max(0.4, pr - 0.1); lastPr = now; fi = 17; layout(); }
  }
  function stopLoop() { cancelAnimationFrame(raf); raf = 0; }
  function start(n) { stopLoop(); disposeWorld(); n = Math.max(3, Math.min(5, n | 0)); W3 = build(n); paused = false; panel(''); root.querySelector('.tn-top').style.visibility = 'visible'; msg(''); joy = null; $('#tn-stick').style.display = 'none'; keys = {}; jumpReq = 0; last = performance.now(); hudT = 0; ft = 8; raf = requestAnimationFrame(loop); layout(); }
  function open() {
    dom(); G.demoStop(); UI.closeAll(); G.ext = true; G.overlay = true; cv = document.getElementById('c'); root.hidden = false; root.insertBefore(cv, root.firstChild); pr = Math.max(0.5, Math.min(0.85, G.pr())); layout(); menu(); if (!raf) raf = requestAnimationFrame(loop);
  }
  function close(toMenu) { PK('stop'); const t = (f) => { try { f(); } catch (e) { } }; t(() => BH.audio.music('menu')); t(stopLoop); t(disposeWorld); W3 = null; paused = false; root.hidden = true; t(() => { const app = document.getElementById('app'); cv.style.cssText = ''; app.insertBefore(cv, app.firstChild); }); G.ext = false; G.overlay = false; t(() => G.resize()); if (toMenu) t(() => UI.showMenu()); t(() => G.wake()); }
  BH.tnt3d = { open, close, start };
})(window);
