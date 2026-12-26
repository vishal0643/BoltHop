/* Mini games: stage BOSS fight (3 lanes, dodge + charge) and TNT RUN (5 platforms, bots, last one standing). Canvas 2D, ~30 fps, stops when closed. */
(function (g) {
  const BH = g.BH, UI = BH.ui, G = BH.game, SV = BH.save, CFG = BH.CONFIG, A = () => BH.audio.sfx, $ = (id) => document.getElementById(id), I = (k, c) => BH.icons.html(k, c);
  const hex = (n) => '#' + ('000000' + n.toString(16)).slice(-6);
  let raf = 0, cur = null;
  function sprite(rb) { const c = document.createElement('canvas'); c.width = c.height = 64; UI.drawRobot(c, rb.spec, false); return c; }
  function loop(step) { cancelAnimationFrame(raf); let last = performance.now(), acc = 0; (function f(now) { raf = requestAnimationFrame(f); acc += now - last; last = now; if (acc < 30) return; const dt = Math.min(0.06, acc / 1000); acc = 0; step(dt); })(last); }
  function stop() { cancelAnimationFrame(raf); raf = 0; cur = null; }
  UI.miniStop = stop;
  const heart = (c, x, y, s, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(x, y + s * .35); c.bezierCurveTo(x - s * .6, y - s * .3, x - s * .15, y - s * .7, x, y - s * .2); c.bezierCurveTo(x + s * .15, y - s * .7, x + s * .6, y - s * .3, x, y + s * .35); c.fill(); };
  function grant(stg) { const out = []; for (const rb of BH.robots.list) if (rb.stage === stg && !SV.has('robots', rb.id)) { SV.own('robots', rb.id); out.push({ kind: 'robot', id: rb.id }); } for (const th of BH.themes.list) if (th.stage === stg && !SV.has('themes', th.id)) { SV.own('themes', th.id); out.push({ kind: 'theme', id: th.id }); } return out; }
  function unlCards(list) { return list.map((u) => { const it = u.kind === 'robot' ? BH.robots.byId[u.id] : BH.themes.byId[u.id]; return `<div class="unl">${I('gift', 'xs')}New ${u.kind}: ${it.name}</div>`; }).join(''); }
  function res(id, html) { const r = $(id); r.innerHTML = html; r.hidden = false; }

  /* ================= BOSS ================= */
  const BW = 300, BH_ = 440, PY = 380;
  function boss(w) {
    UI.closeAll(); w = Math.max(0, Math.min(CFG.worlds.length - 1, w | 0)); const W = CFG.worlds[w], stg = w + 1, rb = BH.robots.get(SV.d.equip.robot), me = sprite(rb), cv = $('bs-cv'), c = cv.getContext('2d');
    const B = cur = { kind: 'boss', w, stg, lane: 1, px: 150, hp: 3, max: 6 + stg, bh: 6 + stg, t: 0, inv: 0, objs: [], nextShot: 1.2, nextCell: 0.8, shake: 0, flash: 0, done: 0, bx: 150, bdir: 1 };
    const speed = 170 + stg * 22, gapS = Math.max(0.55, 1.15 - stg * 0.09); $('bs-res').hidden = true; $('bs-rib').textContent = W.name + ' boss'; UI.open('boss'); hearts(B);
    const lx = (l) => BW / 6 + l * BW / 3;
    B.go = (l) => { if (!B.done) B.lane = Math.max(0, Math.min(2, l)); };
    function end(won) { if (B.done) return; B.done = won ? 1 : 2; setTimeout(() => { stop(); if (won) { A().win(); const first = !SV.d.boss[w], un = first ? grant(stg) : [], coins = first ? 40 + stg * 15 : 15, pw = first ? 3 : 1; SV.d.coins += coins; SV.d.power += pw; SV.d.boss[w] = 1; SV.persist(); UI.wallet();
        res('bs-res', `<div class="banner" style="font-size:34px">Boss defeated!</div><div class="rew"><span class="chip co">${I('coin', 'sm')}+${coins}</span><span class="chip pw">${I('power', 'sm')}+${pw}</span></div>${unlCards(un)}<div class="row2"><button class="btn green" data-a="levels">${I('levels')}Continue</button></div>`); }
      else { A().lose(); res('bs-res', `<div class="banner" style="font-size:32px;color:#c2303a">Boss wins!</div><div class="row2"><button class="btn green" data-a="boss:${w}">${I('restart')}Try again</button><button class="btn grey sm" data-a="levels">${I('levels')}Levels</button></div>`); } }, 1100); }
    function draw() {
      c.setTransform(cv.width / BW, 0, 0, cv.height / BH_, 0, 0); const sh = B.shake > 0 ? (Math.random() - .5) * 8 : 0; c.clearRect(0, 0, BW, BH_);
      const gr = c.createLinearGradient(0, 0, 0, BH_); gr.addColorStop(0, W.sky[0]); gr.addColorStop(1, W.sky[2]); c.fillStyle = gr; c.fillRect(0, 0, BW, BH_);
      for (let l = 0; l < 3; l++) { c.fillStyle = l === B.lane ? 'rgba(255,255,255,.22)' : 'rgba(255,255,255,.1)'; c.fillRect(l * 100 + 4, 110, 92, 330); }
      for (const o of B.objs) if (o.warn > 0) { c.fillStyle = 'rgba(255,60,60,' + (0.25 + 0.2 * Math.sin(B.t * 30)) + ')'; c.fillRect(o.lane * 100 + 4, 110, 92, 330); c.fillStyle = '#fff'; c.font = '900 30px sans-serif'; c.textAlign = 'center'; c.fillText('!', lx(o.lane), 150); }
      // boss
      c.save(); c.translate(B.bx + sh, 60); const f = B.flash > 0; c.fillStyle = f ? '#fff' : W.accent; c.strokeStyle = '#241046'; c.lineWidth = 5; c.beginPath(); c.roundRect(-70, -42, 140, 92, 26); c.fill(); c.stroke();
      c.fillStyle = f ? '#fff' : '#241046'; c.beginPath(); c.moveTo(-60, -40); c.lineTo(-50, -68); c.lineTo(-30, -42); c.moveTo(60, -40); c.lineTo(50, -68); c.lineTo(30, -42); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.ellipse(-28, -8, 17, 14, 0, 0, 7); c.ellipse(28, -8, 17, 14, 0, 0, 7); c.fill(); c.stroke();
      c.fillStyle = '#e8333f'; c.beginPath(); c.arc(-26 + B.bdir * 3, -6, 7, 0, 7); c.arc(30 + B.bdir * 3, -6, 7, 0, 7); c.fill(); c.strokeStyle = '#241046'; c.lineWidth = 6; c.beginPath(); c.moveTo(-46, -30); c.lineTo(-12, -20); c.moveTo(46, -30); c.lineTo(12, -20); c.stroke();
      c.fillStyle = '#241046'; c.beginPath(); c.roundRect(-30, 20, 60, 20, 8); c.fill(); c.fillStyle = '#fff'; for (let i = -24; i < 24; i += 12) c.fillRect(i, 20, 8, 8); c.restore();
      // boss hp
      c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.roundRect(40, 116, 220, 12, 6); c.fill(); c.fillStyle = '#ff5a5f'; c.beginPath(); c.roundRect(40, 116, Math.max(0, 220 * B.bh / B.max), 12, 6); c.fill();
      for (const o of B.objs) if (o.warn <= 0) { if (o.type === 'shot') { c.fillStyle = '#ff4b4b'; c.strokeStyle = '#241046'; c.lineWidth = 3; c.beginPath(); c.arc(lx(o.lane), o.y, 16, 0, 7); c.fill(); c.stroke(); c.fillStyle = '#ffd0d0'; c.beginPath(); c.arc(lx(o.lane) - 5, o.y - 5, 5, 0, 7); c.fill(); } else { c.fillStyle = '#4dd2ff'; c.strokeStyle = '#241046'; c.lineWidth = 3; c.beginPath(); c.moveTo(lx(o.lane), o.y - 18); c.lineTo(lx(o.lane) + 14, o.y); c.lineTo(lx(o.lane), o.y + 18); c.lineTo(lx(o.lane) - 14, o.y); c.closePath(); c.fill(); c.stroke(); } }
      if (!(B.inv > 0 && ((B.t * 14) | 0) % 2)) { c.save(); c.translate(B.px, PY - 6 + (B.done === 2 ? 30 : 0)); if (B.done === 2) c.globalAlpha = .4; c.drawImage(me, -30, -30, 60, 60); c.restore(); }
    }
    function step(dt) {
      B.t += dt; if (B.shake > 0) B.shake -= dt; if (B.flash > 0) B.flash -= dt; if (B.inv > 0) B.inv -= dt;
      B.px += (lx(B.lane) - B.px) * Math.min(1, dt * 14); B.bx += B.bdir * dt * 38; if (B.bx > 210) B.bdir = -1; if (B.bx < 90) B.bdir = 1;
      if (!B.done) { B.nextShot -= dt; B.nextCell -= dt; if (B.nextShot <= 0) { B.nextShot = gapS * (0.8 + Math.random() * 0.5); const l = (Math.random() * 3) | 0; B.objs.push({ type: 'shot', lane: l, y: 130, warn: 0.75 }); if (B.stg >= 3 && Math.random() < 0.5) B.objs.push({ type: 'shot', lane: (l + 1 + ((Math.random() * 2) | 0)) % 3, y: 130, warn: 0.75 }); }
        if (B.nextCell <= 0) { B.nextCell = 1.1 + Math.random() * 0.8; B.objs.push({ type: 'cell', lane: (Math.random() * 3) | 0, y: 135, warn: 0 }); } }
      for (const o of B.objs) { if (o.warn > 0) { o.warn -= dt; continue; } o.y += dt * speed * (o.type === 'cell' ? 0.8 : 1); if (!B.done && Math.abs(o.y - PY) < 26 && o.lane === B.lane) { o.dead = 1;
          if (o.type === 'cell') { B.bh--; B.flash = 0.18; B.shake = 0.2; A().coin(); if (B.bh <= 0) end(true); } else if (B.inv <= 0) { B.hp--; B.inv = 1.1; A().deny(); hearts(B); if (B.hp <= 0) end(false); } } if (o.y > BH_ + 30) o.dead = 1; }
      B.objs = B.objs.filter((o) => !o.dead); draw();
    }
    UI.bossGo = B.go; loop(step);
  }
  function hearts(B) { $('bs-h').innerHTML = [0, 1, 2].map((i) => `<i class="hh${i < B.hp ? ' on' : ''}"></i>`).join(''); }

  const K = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] };
  addEventListener('keydown', (e) => { if (!cur || cur.kind !== 'boss' || !K[e.code]) return; e.preventDefault(); cur.go(cur.lane + K[e.code][0]); });
  function bindCv() {
    const b = $('bs-cv'), pt = (e, el) => { const r = el.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * 300, y: (e.clientY - r.top) / r.height * 440 }; };
    b.addEventListener('pointerdown', (e) => { if (cur && cur.kind === 'boss') { e.preventDefault(); cur.go(Math.floor(pt(e, b).x / 100)); } });
  }
  BH.mini = { state: () => cur, boss, bindCv, stop };
})(window);
