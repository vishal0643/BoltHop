/* Game controller: level loading, input, hop animation, win/lose rules, rewards, hints. Rules live in core/logic.js. */
(function (g) {
  const BH = g.BH = g.BH || {}, LG = BH.logic, S = BH.scene, CFG = BH.CONFIG, SV = BH.save, A = () => BH.audio.sfx, PI = Math.PI;
  const D_UP = 0, D_DOWN = 0, DIRS = { up: -1, down: -1, left: -1, right: -1 };
  for (let i = 0; i < 4; i++) { const x = LG.DX[i], z = LG.DZ[i]; if (z < 0) DIRS.up = i; else if (z > 0) DIRS.down = i; else if (x < 0) DIRS.left = i; else DIRS.right = i; }
  const G = BH.game = { cb: {}, dirs: DIRS, campaign: [], list: [], idx: 0, mode: 'campaign', packName: '', L: null, St: null, hist: [], queue: [], run: null, busy: false, playing: false, over: false,
    coinsGot: 0, overlay: true, autoHint: false, noLose: false, demoPath: null, hintCell: -1, insets: [0, 0], world: 0 };
  const cb = (n, a, b) => { const f = G.cb[n]; if (f) f(a, b); };
  const kid = () => SV.d.s.kid, low = () => SV.d.s.low || (G.weak && !SV.d.s.lowSet), reduce = () => SV.d.s.reduce;

  /* ---------- level lists ---------- */
  G.loadCampaign = (text) => { const r = LG.parsePack(text || ''); G.campaign = r.levels; r.levels.forEach((L, k) => { L.world = Math.floor(k / CFG.stageSize); L.num = (k % CFG.stageSize) + 1; L.gidx = k; }); G.levelErrors = r.errors; if (r.errors.length) console.warn('levels.txt:', r.errors); return r; };
  G.total = () => G.campaign.length;
  G.isLast = () => G.mode === 'campaign' && G.idx >= G.campaign.length - 1;

  /* ---------- start / restart ---------- */
  G.start = (idx) => { G.mode = 'campaign'; G.list = G.campaign; G.packName = ''; load(Math.max(0, Math.min(G.campaign.length - 1, idx | 0))); };
  G.startPack = (levels, mode, name) => { G.mode = mode || 'custom'; G.list = levels; G.packName = name || ''; load(0); };
  function ensureLimits(L) {
    if (!L.par) { const r = LG.solve(L, 22, 20000); if (r.path) L.par = r.path.length; else { L.par = Math.max(1, LG.plainDist(L)); L.unsolved = !r.capped; } }
    if (!L.limit) L.limit = L.par + 2;
  }
  function load(idx) { G.extra = 0; G.revived = 0;
    G.idx = idx; const L = G.list[idx]; ensureLimits(L); G.plan = null; G.L = L; G.St = LG.makeState(L); G.hist = []; G.queue = []; G.run = null; G.busy = false; G.over = false; G.playing = true; G.coinsGot = 0; G.hintCell = -1;
    G.world = L.world != null ? L.world : 0; S.setWorld(G.world); S.vStep = 0; S.sync(L, G.St, { pop: !reduce(), instantSpikes: true }); S.setHintAt(L, -1);
    S.setRobot(SV.d.equip.robot); S.setTheme(SV.d.equip.theme); S.sync(L, G.St, { pop: !reduce(), instantSpikes: true }); fit(); cb('hud'); cb('queue'); wake(); autoHint();
  }
  G.restart = () => { if (!G.L) return; G.extra = 0; G.revived = 0; const L = G.L; S.rig.rover.rotation.z = 0; S.rig.roverIn.rotation.set(0, 0, 0); S.rig.roverIn.scale.set(1, 1, 1); S.rig.blob.visible = true; LG.resetState(L, G.St); G.hist = []; G.queue = []; G.run = null; G.busy = false; G.over = false; G.playing = true; G.coinsGot = 0; S.vStep = 0; S.sync(L, G.St, { pop: false, instantSpikes: true }); S.setHintAt(L, -1); fallers.length = 0; cb('hud'); cb('queue'); wake(); autoHint(); };
  G.next = () => { if (G.idx + 1 < G.list.length) { load(G.idx + 1); return true; } return false; };
  G.stop = () => { G.playing = false; G.run = null; G.busy = false; G.demoPath = null; };

  /* ---------- derived info ---------- */
  G.movesUsed = () => (G.St ? G.St.step : 0);
  G.lim = () => (G.L ? G.L.limit + (G.extra || 0) : 0);
  G.movesLeft = () => (G.L && G.L.limit && !kid() ? Math.max(0, G.lim() - G.St.step) : -1);
  G.coresLeft = () => (G.L ? G.L.nCores - popc(G.St.cores) : 0);
  const popc = (v) => { let c = 0; while (v) { c += v & 1; v >>= 1; } return c; };

  /* ---------- input ---------- */
  G.press = (dir) => {
    if (!G.playing || G.over || G.busy || G.demoPath) return false; BH.audio.unlock();
    if (SV.d.s.mode === 'plan' && G.mode !== 'tutorial') { if (G.queue.length >= 16) { A().deny(); return false; } G.queue.push(dir); A().tap(); updateMarks(); cb('queue'); return true; }
    execute(dir); return true;
  };
  G.go = () => { if (!G.playing || G.over || G.busy || !G.queue.length) return; BH.audio.unlock(); A().go(); runQueue(); };
  function runQueue() { if (!G.queue.length) return; execute(G.queue.shift()); updateMarks(); cb('queue'); }
  G.unqueue = () => { if (G.busy || !G.queue.length) return false; G.queue.pop(); A().undo(); updateMarks(); cb('queue'); return true; };
  // tap a tile: ONLY a tile touching the robot (no auto-pathing) - far taps just wiggle and nudge the player.
  G.tap = (cx, cy) => {
    if (!G.playing || G.over || G.busy || !G.L) return; BH.audio.unlock(); const L = G.L, i = S.pick(L, cx, cy); if (i < 0) return;
    const pos = G.St.pos, px = pos % L.w, pz = (pos / L.w) | 0, x = i % L.w, z = (i / L.w) | 0, dx = x - px, dz = z - pz;
    if (Math.abs(dx) + Math.abs(dz) === 1) { for (let d = 0; d < 4; d++) if (LG.DX[d] === dx && LG.DZ[d] === dz) { G.press(d); return; } }
    if (i === pos) return; A().deny(); wobble = 0.35; cb('toast', 'tapNear');
  };
  G.undo = () => {
    if (!G.playing || G.over || G.busy || G.demoPath) return false; if (G.queue.length && SV.d.s.mode === 'plan') return G.unqueue(); const sn = G.hist.pop(); if (!sn) { A().deny(); return false; }
    restore(sn); A().undo(); return true;
  };
  function snap() { const St = G.St; return { pos: St.pos, hp: St.hp.slice(), cores: St.cores, coins: St.coins, step: St.step, cg: G.coinsGot }; }
  function restore(sn) { const St = G.St; St.pos = sn.pos; St.hp.set(sn.hp); St.cores = sn.cores; St.coins = sn.coins; St.step = sn.step; G.coinsGot = sn.cg; S.vStep = St.step; fallers.length = 0; S.sync(G.L, St, { instantSpikes: true }); cb('hud'); autoHint(); }

  /* ---------- hint (costs power unless kid mode) ---------- */
  G.hint = () => {
    if (!G.playing || G.over || G.busy || G.hinting) return; const cost = kid() ? 0 : CFG.economy.hintPower;
    if (cost && SV.d.power < cost) { A().deny(); cb('toast', 'needPower'); return; }
    const sg0 = sig(G.St), P = G.plan; if (P) { const k = P.sigs.indexOf(sg0); if (k >= 0 && k < P.path.length) return finishHint(cellOf(P.path[k]), cost); }
    G.hinting = true; cb('toast', 'thinking'); const L0 = G.L, snap = LG.makeState(L0); LG.copyState(snap, G.St);
    LG.solveAsync(L0, snap, 30, 30000, (r) => { G.hinting = false; if (G.L !== L0 || !G.playing || G.over || sig(G.St) !== sg0) return; if (!r || !r.path || !r.path.length) { A().deny(); cb('toast', 'noHint'); return; }
      const s2 = LG.makeState(L0), o = {}; LG.copyState(s2, snap); const sigs = [sg0]; for (const d of r.path) { LG.move(L0, s2, d, o); sigs.push(sig(s2)); } G.plan = { path: r.path, sigs }; finishHint(cellOf(r.path[0]), cost); });
  };
  function finishHint(c, cost) { if (c < 0) { A().deny(); cb('toast', 'noHint'); return; } if (cost) { SV.d.power -= cost; SV.persist(); cb('wallet'); } A().hint(); G.hintCell = c; S.setHintAt(G.L, c); wake(); }
  const sig = (St) => St.pos + '|' + St.step + '|' + St.cores + '|' + St.hp.join('');
  function cellOf(d) { const L = G.L, p = G.St.pos; return (((p / L.w) | 0) + LG.DZ[d]) * L.w + (p % L.w) + LG.DX[d]; }
  // The solver runs once; later hints just follow the cached path while the player stays on it.
  function findHint() {
    const sg = sig(G.St), P = G.plan; if (P) { const k = P.sigs.indexOf(sg); if (k >= 0 && k < P.path.length) return cellOf(P.path[k]); }
    const r = LG.solveFrom(G.L, G.St, 30, 20000); if (!r || !r.path || !r.path.length) return -1; const s2 = LG.makeState(G.L), o = {}; LG.copyState(s2, G.St); const sigs = [sg]; for (const d of r.path) { LG.move(G.L, s2, d, o); sigs.push(sig(s2)); }
    G.plan = { path: r.path, sigs }; return cellOf(r.path[0]);
  }
  function autoHint() { if (G.autoHint && G.playing && !G.over) { const c = findHint(); G.hintCell = c; S.setHintAt(G.L, c); cb('autoHint', c); } }
  G.refreshAutoHint = autoHint;

  /* ---------- queue marks (plan mode preview) ---------- */
  function updateMarks() {
    const L = G.L, m = S.marks; let x = G.St.pos % L.w, z = (G.St.pos / L.w) | 0; for (let i = 0; i < m.length; i++) m[i].visible = false;
    G.queue.forEach((d, i) => { x += LG.DX[d]; z += LG.DZ[d]; const mk = m[i]; mk.position.set(x - (L.w - 1) / 2, 0.06, z - (L.h - 1) / 2); mk.visible = true; mk.material = (x < 0 || z < 0 || x >= L.w || z >= L.h) ? S.matMarkBad : S.matMark; });
  }

  /* ---------- hop execution & animation ---------- */
  const fallers = []; let wobble = 0, shake = 0, tNow = 0, dizzyT = 0, lastIn = 0;
  function execute(dir) {
    const L = G.L, St = G.St; G.hist.push(snap()); if (G.hist.length > 80) G.hist.shift(); S.setHintAt(L, -1); G.hintCell = -1; const out = {}, from = St.pos;
    LG.move(L, St, dir, out); G.busy = true; const fx = S.cellX(L, from), fz = S.cellZ(L, from);
    G.run = { ph: 'hop', t: 0, dur: 0.27, fx, fz, tx: fx + LG.DX[dir], tz: fz + LG.DZ[dir], out, from, dir, dead: out.kind === 1 && (out.to < 0 || St.hp[out.to] === 0) };
    S.rig.rover.rotation.y = Math.atan2(LG.DX[dir], LG.DZ[dir]); A().hop(); S.parts && S.parts.wobble && (S.parts.wobble.rotation.z = 0);
    // vacated tile degrades
    if (L.kind[from] !== LG.K_PORTAL) { const hp = St.hp[from]; if (hp === 1) { A().crack(); S.spawnRing(fx, fz); S.setTile(L, from, 1); } else if (hp === 0) { fallers.push({ i: from, vy: 0, t: 0 }); } }
    wake();
  }
  function afterHop() {
    const R = G.run, out = R.out, L = G.L, St = G.St; A().land();
    if (R.dead) { R.ph = 'fall'; R.t = 0; R.dur = 0.8; A().fall(); return; }
    if (out.kind === 3) { R.ph = 'dizzy'; R.t = 0; R.dur = 0.9; A().deny(); shake = 0.3; return; }
    S.spawnRing(R.tx, R.tz);
    if (out.coin >= 0) { S.collectCoin(out.coin); G.coinsGot++; A().coin(); cb('hud'); }
    if (out.core >= 0) { S.collectCore(out.core); A().core(); if (out.unlocked) { S.setBatteryLocked(false); setTimeout(() => A().power(), 140); } cb('hud'); }
    if (out.bounce) { const h2 = St.hp[out.to]; S.setTile(L, out.to, h2); if (h2 === 0) fallers.push({ i: out.to, vy: 0, t: 0 }); else A().crack(); }
    if (out.tele >= 0) { R.ph = 'tele'; R.t = 0; R.dur = 0.5; A().tele(); return; }
    finishStep();
  }
  function finishStep() {
    const R = G.run, out = R.out, L = G.L, St = G.St; S.vStep = St.step; cb('hud');
    if (out.kind === 2) { R.ph = 'win'; R.t = 0; R.dur = 1.0; A().core(); return; }
    G.run = null; G.busy = false;
    if (G.mode !== 'demo' && L.limit && !kid() && !G.noLose && St.step >= G.lim()) { G.over = true; G.lastWhy = 'moves'; setTimeout(() => { if (G.playing) { A().lose(); cb('lose', info(false)); } }, 450); return; }
    if (G.queue.length) { runQueue(); return; } autoHint(); wake();
  }
  function stars() { const m = G.St.step, par = G.L.par || 0; if (!par) return 3; return m <= par ? 3 : m <= par + 2 ? 2 : 1; }
  function info(won) {
    const L = G.L, E = CFG.economy, st = won ? stars() : 0, first = !(G.mode === 'campaign' && SV.stars(G.idx) > 0), cores = popc(G.St.cores);
    let coins = won ? E.baseCoins + E.coinsPerStar * st + G.coinsGot * E.coinPickup : 0, power = won ? cores * E.powerPerCore + (st === 3 ? E.powerThreeStar : 0) : 0; if (won && !first) coins = Math.ceil(coins / 2); if (won && G.mode === 'bonus' && L.bk === 'hard') { coins *= 2; power += 2; }
    return { won, stars: st, coins, power, moves: G.St.step, par: L.par, cores, nCores: L.nCores, coinsGot: G.coinsGot, first, idx: G.idx, mode: G.mode, hasNext: G.idx + 1 < G.list.length, last: G.isLast(), unlocks: [], boss: !!L.boss };
  }
  function win() {
    const L = G.L, r = info(true); A().win();
    if (G.mode === 'campaign') {
      const i = G.idx; if (st0(i) < r.stars) SV.d.stars[i] = r.stars; for (let k = 0; k < i; k++) if (!SV.d.stars[k]) SV.d.stars[k] = 0;
      SV.d.unlocked = Math.max(SV.d.unlocked, Math.min(G.campaign.length - 1, i + 1));
    }
    if (G.mode === 'campaign' || G.mode === 'community' || G.mode === 'custom' || G.mode === 'bonus') { SV.d.coins += r.coins; SV.d.power += r.power; }
    SV.persist(); cb('hud'); cb('wallet'); cb('win', r);
  }
  const st0 = (i) => SV.stars(i);
  G.pressDemo = () => {};

  /* ---------- main loop ---------- */
  const ease = (t) => t * t * (3 - 2 * t);
  function update(dt) {
    tNow += dt; const R = G.run, rv = S.rig.rover, L = G.L, ri = S.rig.roverIn;
    for (let k = fallers.length - 1; k >= 0; k--) { const f = fallers[k], t = S.tiles[f.i]; if (!t) { fallers.splice(k, 1); continue; } f.t += dt; f.vy -= 22 * dt; t.g.position.y += f.vy * dt; t.g.rotation.z += dt * 1.5; if (f.t > 0.12 && !f.fx) { f.fx = 1; A().crumble(); S.spawnCrumbs(t.g.position.x, t.g.position.z); } if (t.g.position.y < -7) { t.g.visible = false; t.g.position.y = 0; t.g.rotation.z = 0; fallers.splice(k, 1); } }
    if (R) {
      R.t += dt / R.dur; const t = Math.min(1, R.t);
      if (R.ph === 'hop') {
        const e = ease(t); rv.position.x = R.fx + (R.tx - R.fx) * e; rv.position.z = R.fz + (R.tz - R.fz) * e; rv.position.y = Math.sin(t * PI) * 0.62; const sq = t < 0.14 ? 1 - 0.18 * (t / 0.14) : t > 0.86 ? 1 - 0.14 * ((t - 0.86) / 0.14) : 1 + 0.1 * Math.sin(t * PI); ri.scale.set(1 + (1 - sq) * 0.5, sq, 1 + (1 - sq) * 0.5);
        S.rig.blob.position.set(rv.position.x, 0.02, rv.position.z); S.rig.blob.scale.setScalar(1 - rv.position.y * 0.45);
        if (t >= 1) { rv.position.y = 0; ri.scale.set(1, 1, 1); afterHop(); }
      } else if (R.ph === 'fall') { rv.position.y = -t * t * 7; rv.rotation.z = t * 2.2; ri.rotation.x = t * 3; S.rig.blob.visible = false; if (t >= 1) { rv.rotation.z = 0; ri.rotation.x = 0; fail('fell'); } }
      else if (R.ph === 'dizzy') { ri.rotation.y = tNow * 18; ri.position.y = 0; if (S.parts) S.parts.wobble.rotation.z = Math.sin(tNow * 20) * 0.4; if (t >= 1) { ri.rotation.y = 0; if (S.parts) S.parts.wobble.rotation.z = 0; fail('spiked'); } }
      else if (R.ph === 'tele') {
        const L2 = L, to = G.St.pos; if (t < 0.5) { const k = 1 - t * 2; ri.scale.set(k, 1 + (1 - k) * 0.6, k); if (t > 0.45 && !R.moved) { R.moved = 1; } } else { if (!R.moved) R.moved = 1; rv.position.set(S.cellX(L2, to), 0, S.cellZ(L2, to)); S.rig.blob.position.set(rv.position.x, 0.02, rv.position.z); const k = (t - 0.5) * 2; ri.scale.set(k, 1 + (1 - k) * 0.6, k); S.spawnRing(rv.position.x, rv.position.z); }
        if (t >= 1) { ri.scale.set(1, 1, 1); finishStep(); }
      } else if (R.ph === 'win') {
        rv.position.y = Math.abs(Math.sin(t * PI * 3)) * 0.5; ri.rotation.y = t * PI * 4; S.battery.scale.setScalar(Math.max(0.001, 1 - t * 1.2)); S.rig.blob.position.set(rv.position.x, 0.02, rv.position.z);
        if (!R.fired && t > 0.25) { R.fired = 1; S.burstSparks(S.battery.position.x, 0.6, S.battery.position.z, 18); }
        if (t >= 1) { rv.position.y = 0; ri.rotation.y = 0; G.run = null; G.busy = false; G.over = true; win(); }
      }
    } else if (G.playing && L) {
      if (wobble > 0) { wobble -= dt; ri.rotation.z = Math.sin(wobble * 40) * 0.18 * (wobble / 0.35); if (wobble <= 0) ri.rotation.z = 0; }
      // idle bob + demo autoplay
      ri.position.y = Math.sin(tNow * 2.4) * 0.02; if (G.demoPath) demoTick(dt);
    }
    if (shake > 0) { shake -= dt; S.camera.position.x += (Math.random() - .5) * 0.2 * Math.min(1, shake * 4); }
  }
  let demoWait = 0.8;
  function demoTick(dt) { demoWait -= dt; if (demoWait > 0 || G.busy) return; if (G.over) return; const d = G.demoPath.shift(); if (d == null) { G.demoPath = null; setTimeout(() => { if (!G.demoOff && G.mode === 'demo') G.demoStart(); }, 900); return; } demoWait = 0.18; execute(d); }
  const DEMO = 's b b c\nc a b b\nc c b g'; let demoL = null;
  G.demoStart = () => { if (!demoL) { const r = LG.parsePack(DEMO).levels[0]; r.world = 0; r.limit = 20; r.par = 6; r.path = (LG.solve(r, 12, 5000).path || []).slice(); demoL = r; } G.demoOff = false; G.noLose = true; G.startPack([demoL], 'demo'); G.demoPath = demoL.path.slice(); demoWait = 1.0; };
  G.demoStop = () => { G.demoOff = true; G.demoPath = null; G.noLose = false; };
  function fail(why) { G.run = null; G.busy = false; if (G.mode === 'demo' || G.mode === 'tutorial' || G.noLose || kid()) { cb('toast', why); G.over = false; G.restartSoft(); return; } G.over = true; G.lastWhy = why; A().lose(); { const r = info(false); r.why = why; cb('lose', r); } }
  G.revive = () => { /* rewarded second chance: +5 moves when out of moves, otherwise step back before the fatal hop */
    if (!G.over || !G.L) return false; G.revived = (G.revived || 0) + 1;
    if (G.lastWhy === 'moves') G.extra = (G.extra || 0) + 5;
    else { const sn = G.hist.pop(); if (!sn) { G.revived--; return false; } const rv = S.rig.rover; rv.rotation.z = 0; rv.position.y = 0; S.rig.roverIn.rotation.set(0, 0, 0); S.rig.roverIn.scale.set(1, 1, 1); S.rig.blob.visible = true; if (S.parts && S.parts.wobble) S.parts.wobble.rotation.z = 0; restore(sn); }
    G.run = null; G.busy = false; G.queue.length = 0; G.over = false; G.overlay = false; cb('hud'); wake(); return true;
  };
  G.restartSoft = () => { const L = G.L; S.rig.rover.rotation.z = 0; S.rig.roverIn.rotation.set(0, 0, 0); S.rig.roverIn.scale.set(1, 1, 1); S.rig.blob.visible = true; G.restart(); };
  G.quickToast = null;

  /* ---------- render loop (throttled; idle ~10fps) ---------- */
  let rafId = 0, last = 0, lastDraw = 0, ftAvg = 16, rs = 1, hidden = false, activeUntil = 0;
  function wake() { activeUntil = performance.now() + 700; if (!rafId && !hidden) rafId = requestAnimationFrame(frame); }
  G.wake = wake;
  function frame(now) {
    rafId = 0; if (hidden || G.ext) return; const dtReal = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
    const animating = !!G.run || fallers.length || wobble > 0 || shake > 0 || now < activeUntil; const idleGap = G.overlay ? 260 : low() ? 160 : S.hint.g.visible ? 50 : 100;
    const cap = G.mode === 'demo' ? 42 : low() ? 33 : 0;
    if ((!animating && now - lastDraw < idleGap) || (animating && cap && now - lastDraw < cap)) { rafId = requestAnimationFrame(frame); return; }
    const t0 = performance.now(); const dt = lastDraw ? Math.min(0.1, (now - lastDraw) / 1000) : dtReal; lastDraw = now;
    if (G.L) { const fxBusy = S.updateFx(dt); update(dt); const act = S.ambient(dt, tNow, false); if (fxBusy || act) activeUntil = Math.max(activeUntil, now + 120); S.camera.position.x = S.camera.position.x; S.render(); }
    const ft = performance.now() - t0; if (animating) { ftAvg += (ft - ftAvg) * 0.08; if (ftAvg > 20 && rs > 0.5) { rs = Math.max(0.5, rs - 0.1); ftAvg = 14; G.resize(); } }
    rafId = requestAnimationFrame(frame);
  }
  document.addEventListener('visibilitychange', () => { hidden = document.hidden; if (!hidden) { last = performance.now(); wake(); } });

  /* ---------- layout ---------- */
  function fit() { if (G.L) S.fit(G.L, G.insets[0], G.insets[1], G.insets[2]); }
  G.setInsets = (t, b, sd) => { G.insets = [t, b, sd || 0]; fit(); wake(); };
  // Picture sharpness: Auto picks from the device (RAM, cores, screen density); the player can force Low / Medium / High.
  function basePR() { const d = g.devicePixelRatio || 1, m = SV.d.s.res || 'auto';
    if (m === 'low') return 0.6; if (m === 'med') return Math.min(d, 1); if (m === 'high') return Math.min(d, 2);
    if (low()) return Math.min(d, 1) * 0.85; const c = navigator.hardwareConcurrency || 4, mem = navigator.deviceMemory || 4; return mid(c, mem) ? Math.min(d, 1.25) : Math.min(d, 2); }
  const mid = (c, mem) => c <= 6 || mem <= 4;
  G.autoRes = () => { const d = g.devicePixelRatio || 1; return low() ? 'Low' : mid(navigator.hardwareConcurrency || 4, navigator.deviceMemory || 4) ? 'Medium' : 'High'; };
  G.pr = () => basePR();
  G.resize = () => { if (G.ext) return; const a = G.app || document.body, w = Math.max(1, a.clientWidth), h = Math.max(1, a.clientHeight); const pr = basePR() * rs; S.resize(w, h, Math.max(0.5, pr)); fit(); wake(); };
  G.weak = (navigator.deviceMemory && navigator.deviceMemory <= 2) || (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4);
  G.boot = (canvas, app) => { G.app = app; S.init(canvas, app); G.resize(); addEventListener('resize', G.resize); addEventListener('orientationchange', () => setTimeout(G.resize, 150)); };
  G.isLow = () => low();
  G.setLow = () => { rs = 1; G.resize(); };

  /* ---------- keyboard + pointer ---------- */
  const KEYS = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
  addEventListener('keydown', (e) => { if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return; if (G.overlay || !G.playing) return; const k = KEYS[e.code];
    if (k) { e.preventDefault(); G.press(DIRS[k]); } else if (e.code === 'KeyZ' || e.code === 'Backspace') { e.preventDefault(); G.undo(); } else if (e.code === 'KeyR') G.restart(); else if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); G.go(); } else if (e.code === 'KeyH') G.hint(); });
  G.bindCanvas = (el) => { el.addEventListener('pointerdown', (e) => { if (G.overlay) return; G.tap(e.clientX, e.clientY); }); };
  G.info = () => ({ idx: G.idx, mode: G.mode, step: G.St && G.St.step, pos: G.St && G.St.pos, over: G.over, busy: G.busy, cores: G.St && G.St.cores, coinsGot: G.coinsGot, queue: G.queue.slice() });
})(typeof window !== 'undefined' ? window : globalThis);
