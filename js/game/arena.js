/* Shared shell for the 3D mini games (Boss fight, Color Floor, Zone Grab): own full-window root, canvas always 16:9 (never stretched),
   floating joystick + keyboard, A/B buttons, countdown, pause, results, adaptive pixel ratio. A game supplies build/update/hud/result. */
(function (g) {
  const BH = g.BH, T = g.THREE, S = BH.scene, G = BH.game, SV = BH.save, UI = BH.ui, A = () => BH.audio.sfx, I = (k, c) => BH.icons.html(k, c), ASPECT = 16 / 9;
  function robotMesh(rb, scale) { // equipped-style robot merged by material (3-6 draw calls)
    const r = S.makeRobot(rb.spec); r.group.updateMatrixWorld(true); const by = new Map(), olds = [];
    r.group.traverse((o) => { if (!o.isMesh) return; let gm = o.geometry.clone(); gm.applyMatrix4(o.matrixWorld); if (gm.index) { const n = gm.toNonIndexed(); gm.dispose(); gm = n; } gm.deleteAttribute('uv'); if (!by.has(o.material)) by.set(o.material, []); by.get(o.material).push(gm); olds.push(o.geometry); });
    const grp = new T.Group(), geos = []; by.forEach((arr, mat) => { const m = T.mergeGeometries(arr); arr.forEach((x) => x.dispose()); if (m) { geos.push(m); grp.add(new T.Mesh(m, mat)); } }); olds.forEach((x) => x.dispose()); grp.scale.setScalar(scale || 1);
    const mats = [...by.keys()]; return { group: grp, dispose() { geos.forEach((x) => x.dispose()); mats.forEach((m) => m.dispose()); } };
  }
  function make(cfg) {
    let fi = 17, root = null, cv = null, W = null, raf = 0, paused = false, joy = null, keys = {}, pr = 1, ft = 8, lastPr = 0, last = 0, hudT = 0, aReq = 0, bReq = 0, aHeld = false, bHeld = false, count = 0, open_ = false;
    const q = (s) => root.querySelector(s), panel = (h) => { const p = q('.tn-panel'); p.innerHTML = h; p.style.display = h ? 'flex' : 'none'; };
    const msg = (t, ms) => { const m = q('.tn-msg'); m.textContent = t; m.style.opacity = t ? 1 : 0; if (ms) setTimeout(() => { if (m.textContent === t) m.style.opacity = 0; }, ms); };
    function dom() {
      if (root) return; root = document.createElement('div'); root.className = 'arena'; root.hidden = true;
      root.innerHTML = `<div class="tn-top"><button class="btn grey sm" data-t="exit">${I('back')}Exit</button><div class="chip tn-time">0:00</div><div class="chip tn-alive"></div><button class="ibtn" data-t="pause" aria-label="Pause">${I('pause')}</button></div>
        <div class="tn-extra"></div><div class="tn-msg"></div><div class="tn-rot">Turn your phone sideways for a bigger view</div><div class="tn-stick"><i></i></div>
        ${cfg.btnA ? `<button class="tn-jump" data-b="a">${cfg.btnA}</button>` : ''}${cfg.btnB ? `<button class="tn-btn2" data-b="b">${cfg.btnB}</button>` : ''}<div class="tn-panel"></div>`;
      document.body.appendChild(root);
      BH.fastTap(root, act);
      root.querySelectorAll('[data-b]').forEach((b) => { b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (b.dataset.b === 'a') { aReq = 0.18; aHeld = true; } else { bReq = 0.18; bHeld = true; } }); const rel = () => { if (b.dataset.b === 'a') aHeld = false; else bHeld = false; }; b.addEventListener('pointerup', rel); b.addEventListener('pointerleave', rel); b.addEventListener('pointercancel', rel); });
      root.addEventListener('pointerdown', (e) => { if (e.target.closest('button') || !W || !W.play) return; const r = q('.tn-stick'); joy = { id: e.pointerId, x0: e.clientX, y0: e.clientY, dx: 0, dy: 0 }; r.style.display = 'block'; r.style.left = e.clientX + 'px'; r.style.top = e.clientY + 'px'; r.firstChild.style.transform = ''; });
      addEventListener('pointermove', (e) => { if (!joy || e.pointerId !== joy.id) return; let dx = e.clientX - joy.x0, dy = e.clientY - joy.y0; const l = Math.hypot(dx, dy), m = 46; if (l > m) { dx *= m / l; dy *= m / l; } joy.dx = dx / m; joy.dy = dy / m; q('.tn-stick').firstChild.style.transform = `translate(${dx}px,${dy}px)`; });
      const up = (e) => { if (joy && e.pointerId === joy.id) { joy = null; q('.tn-stick').style.display = 'none'; } }; addEventListener('pointerup', up); addEventListener('pointercancel', up);
      addEventListener('keydown', (e) => { if (!open_) return; const c = e.code; if (c === 'Space') { e.preventDefault(); aReq = 0.18; aHeld = true; } else if (c === 'ShiftLeft' || c === 'KeyF' || c === 'KeyE') { bReq = 0.18; bHeld = true; } else if (c === 'Escape' || c === 'KeyP') act(paused ? 'resume' : 'pause'); else if (/^(Arrow|Key[WASD])/.test(c)) { e.preventDefault(); keys[c] = 1; } });
      addEventListener('keyup', (e) => { delete keys[e.code]; if (e.code === 'Space') aHeld = false; if (e.code === 'ShiftLeft' || e.code === 'KeyF' || e.code === 'KeyE') bHeld = false; });
      addEventListener('resize', () => { if (open_) setTimeout(layout, 30); }); addEventListener('orientationchange', () => { if (open_) setTimeout(layout, 200); });
      document.addEventListener('visibilitychange', () => { if (document.hidden && W && W.play && !W.over) act('pause'); });
    }
    function layout() {
      const vw = innerWidth, vh = innerHeight, portrait = vh > vw; let w, h, x, y;
      w = vw; h = vh; x = 0; y = 0; BH.mgA = vw / vh; /* canvas fills the whole screen in any orientation; cameras re-fit to its shape */
      const s = cv.style; s.position = 'absolute'; s.inset = 'auto'; s.left = x + 'px'; s.top = y + 'px'; s.width = w + 'px'; s.height = h + 'px'; root.classList.toggle('portrait', portrait);
      const r = q('.tn-rot'); r.style.display = portrait ? 'block' : 'none'; r.style.top = (vh - 200) + 'px'; S.resize(w, h, pr); if (cfg.refit && W && W.cam) cfg.refit(W);
    }
    function input() {
      const i = { x: 0, z: 0, m: 0, a: aReq > 0, aHeld, b: bReq > 0, bHeld }; if (joy) { const l = Math.hypot(joy.dx, joy.dy); if (l > 0.18) { i.x = joy.dx / l; i.z = joy.dy / l; i.m = Math.min(1, l); } }
      const kx = (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0), kz = (keys.ArrowDown || keys.KeyS ? 1 : 0) - (keys.ArrowUp || keys.KeyW ? 1 : 0); if ((kx || kz) && !i.m) { const l = Math.hypot(kx, kz); i.x = kx / l; i.z = kz / l; i.m = 1; } return i;
    }
    const PK = (f) => { try { window.Poki && window.Poki[f](); } catch (e) { } };
    function act(a) {
      if (a === 'exit') return close(true);
      if (a === 'pause') { if (!W || !W.play || W.over) return; PK('stop'); paused = true; panel(`<div class="banner" style="font-size:30px">Paused</div><div class="row2"><button class="btn green" data-t="resume">${I('play')}Resume</button><button class="btn grey sm" data-t="menu">Menu</button></div>`); return; }
      if (a === 'resume') { const go = () => { paused = false; panel(''); last = performance.now(); }; if (window.Poki) window.Poki.commercialBreak().then((ok) => { if (ok) go(); }); else go(); return; }
      if (a.slice(0, 5) === 'start') { const again = W && W.shown, n = +a.slice(6); if (again && window.Poki) { window.Poki.commercialBreak().then((ok) => { if (ok) start(n); }); return; } return start(n); }
      if (a === 'menu') return menu();
    }
    function menu() {
      PK('stop'); stop(); dispose(); W = null; paused = false; q('.tn-top').style.visibility = 'hidden'; msg(''); q('.tn-extra').innerHTML = '';
      panel(`<div class="banner" style="font-size:32px">${cfg.title}</div><div class="tag" style="font-size:14px;max-width:290px">${cfg.tag}</div><div class="tag">${cfg.optLabel || 'Players'}</div><div class="row2">${cfg.opts.map((o) => `<button class="btn ${o[2] || 'blue'}" data-t="start:${o[1]}">${o[0]}</button>`).join('')}</div><button class="btn grey sm" data-t="exit">${I('home')}Home</button>`);
    }
    function dispose() { if (W && cfg.dispose) cfg.dispose(W); if (W && W.scene) W.scene.traverse((o) => { if (o.geometry && !o._keep) o.geometry.dispose(); }); }
    function stop() { cancelAnimationFrame(raf); raf = 0; }
    function start(n) {
      stop(); dispose(); paused = false; panel(''); q('.tn-top').style.visibility = 'visible'; q('.tn-extra').innerHTML = ''; msg(''); joy = null; q('.tn-stick').style.display = 'none'; keys = {}; aReq = bReq = 0; aHeld = bHeld = false;
      W = cfg.build(n, { q, msg, I }); W.t = 0; W.play = false; W.over = false; count = 3.2; last = performance.now(); hudT = 0; ft = 8; raf = requestAnimationFrame(loop); layout(); if (cfg.music) BH.audio.music(cfg.music);
    }
    function loop(now) {
      raf = requestAnimationFrame(loop); if (!W || paused) { last = now; return; } const fr = now - last; fi += (Math.min(fr, 100) - fi) * 0.08; const dt = Math.min(0.066, fr / 1000 || 0.016); last = now; const t0 = performance.now();
      if (count > 0) { count -= dt; const c = Math.ceil(count - 0.2); msg(c > 0 ? '' + c : 'GO!'); if (count <= 0.2 && !W.play) { W.play = true; PK('start'); A().go(); setTimeout(() => msg(''), 500); } else if (c !== W._c && c > 0) { W._c = c; A().tick(); } }
      const inp = input(); if (aReq > 0) aReq -= dt; if (bReq > 0) bReq -= dt;
      if (W.play) W.t += dt; cfg.update(W, dt, inp); if (W.over && !W.shown) { W.shown = true; finish(); }
      if (cfg.view) cfg.view(W, dt); S.renderer.render(W.scene, W.cam);
      hudT -= dt; if (hudT <= 0) { hudT = 0.2; const h = cfg.hud(W) || {}, tt = W.play ? W.t | 0 : 0; q('.tn-time').textContent = h.time || Math.floor(tt / 60) + ':' + ('0' + (tt % 60)).slice(-2); q('.tn-alive').innerHTML = h.right || ''; if (cfg.extra) { const ex = q('.tn-extra'), hx = cfg.extra(W); if (ex._h !== hx) { ex._h = hx; ex.innerHTML = hx; } } }
      ft += (performance.now() - t0 - ft) * 0.05; if (fi > 25 && pr > 0.4 && now - lastPr > 900) { pr = Math.max(0.4, pr - 0.1); lastPr = now; fi = 17; layout(); }
    }
    function finish() {
      PK('stop'); const r = cfg.result(W); SV.d.coins += r.coins | 0; SV.persist(); UI.wallet(); if (r.win) A().win(); else A().lose(); msg('');
      panel(`<div class="banner" style="font-size:32px">${r.title}</div>${r.lines.map((l) => `<div class="tag" style="font-size:14px">${l}</div>`).join('')}<div class="rew"><span class="chip co">${I('coin', 'sm')}<b>+${r.coins | 0}</b></span></div><div class="row2"><button class="btn green" data-t="start:${W.n}">${I('restart')}Play again</button><button class="btn blue sm" data-t="menu">Menu</button><button class="btn grey sm" data-t="exit">${I('home')}Home</button></div>`);
    }
    function openG() { dom(); G.demoStop(); UI.closeAll(); G.ext = true; G.overlay = true; cv = document.getElementById('c'); root.hidden = false; root.insertBefore(cv, root.firstChild); pr = Math.max(0.5, Math.min(0.85, G.pr())); open_ = true; layout(); menu(); }
    function close(toMenu) { PK('stop'); open_ = false; const t = (f) => { try { f(); } catch (e) { } }; t(() => BH.audio.music('menu')); t(stop); t(dispose); W = null; paused = false; root.hidden = true; t(() => { const app = document.getElementById('app'); cv.style.cssText = ''; app.insertBefore(cv, app.firstChild); }); G.ext = false; G.overlay = false; t(() => G.resize()); if (toMenu) t(() => UI.showMenu()); t(() => G.wake()); }
    return { open: openG, close, start, state: () => W, menu, cfg };
  }
  BH.arena = { make, robotMesh };
})(window);
