/* ZONE GRAB (paper.io style): leave your land, draw a loop, come back to claim everything inside. If anyone touches your trail you lose your land (you respawn).
   Offline with bots (online play comes later). Flat painted-texture map + merged robots. */
(function (g) {
  const BH = g.BH, T = g.THREE, SV = BH.save, A = () => BH.audio.sfx, AR = BH.arena, PI = Math.PI, GW = 32, GH = 18, N = GW * GH, DUR = 90, ELEV = 76 * PI / 180, PX = 4;
  const COL = [0x2fa8ff, 0xff3d9a, 0x38d16a, 0xffc400, 0xb06bff], HEXS = COL.map((c) => '#' + c.toString(16).padStart(6, '0')), DX = [1, 0, -1, 0], DZ = [0, 1, 0, -1];
  const mix = (c, k) => { const r = c >> 16 & 255, g2 = c >> 8 & 255, b = c & 255; return [r + (255 - r) * k, g2 + (255 - g2) * k, b + (255 - b) * k]; };
  const FILL = COL.map((c) => [c >> 16 & 255, c >> 8 & 255, c & 255]), TRAIL = COL.map((c) => mix(c, 0.45));
  let W = null;
  function fit(cam) {
    const up = new T.Vector3(0, Math.cos(ELEV), -Math.sin(ELEV)); let mnR = 1e9, mxR = -1e9, mnU = 1e9, mxU = -1e9;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const hh of [0, 1.2]) { const px = sx * GW / 2, pz = sz * GH / 2, u = up.y * hh + up.z * pz; mnR = Math.min(mnR, px); mxR = Math.max(mxR, px); mnU = Math.min(mnU, u); mxU = Math.max(mxU, u); }
    mnR -= 0.3; mxR += 0.3; mnU -= 0.3; mxU += 0.3; let cw = mxR - mnR, ch = mxU - mnU; const AS = BH.mgA || 16 / 9; if (cw / ch < AS) cw = ch * AS; else ch = cw / AS; const cR = (mnR + mxR) / 2, cU = (mnU + mxU) / 2;
    cam.position.set(0, Math.sin(ELEV) * 50, Math.cos(ELEV) * 50); cam.lookAt(0, 0, 0); cam.left = cR - cw / 2; cam.right = cR + cw / 2; cam.bottom = cU - ch / 2; cam.top = cU + ch / 2; cam.updateProjectionMatrix();
  }
  const inb = (x, z) => x >= 0 && z >= 0 && x < GW && z < GH;
  function paint(i) { // repaint one cell (4x4 block) into the data texture
    const cxi = i % GW, czi = (i / GW) | 0, row0 = czi * PX; let c; if (W.trail[i] >= 0) c = TRAIL[W.trail[i]]; else if (W.own[i] >= 0) c = FILL[W.own[i]]; else c = (cxi + czi) & 1 ? [14, 20, 40] : [8, 13, 30];
    for (let y = 0; y < PX; y++) for (let x = 0; x < PX; x++) { const o = ((row0 + y) * GW * PX + cxi * PX + x) * 4, edge = (x === 0 || y === 0) ? 0.9 : 1; W.px[o] = c[0] * edge; W.px[o + 1] = c[1] * edge; W.px[o + 2] = c[2] * edge; W.px[o + 3] = 255; } W.tdirty = true;
  }
  const score = (k) => W.cnt[k];
  function claim(p) {
    const k = p.id; for (const c of p.trail) { W.trail[c] = -1; if (W.own[c] !== k) { if (W.own[c] >= 0) W.cnt[W.own[c]]--; W.own[c] = k; W.cnt[k]++; } paint(c); } p.trail = [];
    const reach = new Uint8Array(N), st = []; const push = (x, z) => { const i = z * GW + x; if (!reach[i] && W.own[i] !== k) { reach[i] = 1; st.push(i); } };
    for (let x = 0; x < GW; x++) { push(x, 0); push(x, GH - 1); } for (let z = 0; z < GH; z++) { push(0, z); push(GW - 1, z); }
    while (st.length) { const i = st.pop(), x = i % GW, z = (i / GW) | 0; if (x > 0) push(x - 1, z); if (x < GW - 1) push(x + 1, z); if (z > 0) push(x, z - 1); if (z < GH - 1) push(x, z + 1); }
    let gained = 0; for (let i = 0; i < N; i++) if (!reach[i] && W.own[i] !== k) { if (W.own[i] >= 0) W.cnt[W.own[i]]--; W.own[i] = k; W.cnt[k]++; if (W.trail[i] >= 0) { const q = W.pl[W.trail[i]]; if (q && q !== p) killTrail(q); } paint(i); gained++; } if (p.me && gained) A().star(1);
  }
  function killTrail(q) { for (const c of q.trail) { W.trail[c] = -1; paint(c); } q.trail = []; }
  function die(p) {
    if (!p.alive) return; p.alive = false; killTrail(p); for (let i = 0; i < N; i++) if (W.own[i] === p.id) { W.own[i] = -1; paint(i); } W.cnt[p.id] = 0; p.rt = 2.2; p.g.visible = false; p.ring.visible = false; p.plan = null; if (p.me) { A().lose(); W.hitT = 1.4; }
  }
  function respawn(p) {
    for (let t = 0; t < 60; t++) { const x = 2 + ((Math.random() * (GW - 4)) | 0), z = 2 + ((Math.random() * (GH - 4)) | 0); let ok = true; for (let a = -2; a <= 2 && ok; a++) for (let b = -2; b <= 2; b++) { const i = (z + b) * GW + x + a; if (!inb(x + a, z + b) || W.own[i] >= 0 || W.trail[i] >= 0) { ok = false; break; } } if (!ok && t < 59) continue;
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const i = (z + b) * GW + x + a; if (W.own[i] >= 0) W.cnt[W.own[i]]--; W.own[i] = p.id; W.cnt[p.id]++; paint(i); } p.x = x + 0.5; p.z = z + 0.5; p.dir = Math.abs(x - GW / 2) > Math.abs(z - GH / 2) ? (x < GW / 2 ? 0 : 2) : (z < GH / 2 ? 1 : 3); p.alive = true; p.g.visible = true; p.ring.visible = true; p.cell = z * GW + x; p.plan = null; return; }
  }
  function enter(p, i) {
    const k = p.id; p.cell = i;
    if (W.trail[i] === k) { die(p); return; } if (W.trail[i] >= 0) { const q = W.pl[W.trail[i]]; die(q); }
    if (W.own[i] === k) { if (p.trail.length) claim(p); } else { W.trail[i] = k; p.trail.push(i); paint(i); }
    if (!p.me) think(p);
  }
  function nearestHome(p) { let bd = 1e9, bx = p.x, bz = p.z; for (let i = 0; i < N; i += 2) if (W.own[i] === p.id) { const d = Math.abs((i % GW) + 0.5 - p.x) + Math.abs(((i / GW) | 0) + 0.5 - p.z); if (d < bd) { bd = d; bx = (i % GW) + 0.5; bz = ((i / GW) | 0) + 0.5; } } return [bx, bz]; }
  function think(p) {
    const k = p.id, home = W.own[p.cell] === k; const ahead = (d) => { const x = Math.floor(p.x) + DX[d], z = Math.floor(p.z) + DZ[d]; return inb(x, z) && W.trail[z * GW + x] !== k; };
    if (home) { if (!p.plan) { const dirs = [0, 1, 2, 3].filter((d) => d !== (p.dir + 2) % 4 && [1, 2, 3, 4].every((s) => { const x = Math.floor(p.x) + DX[d] * s, z = Math.floor(p.z) + DZ[d] * s; return inb(x, z); })); p.dir = dirs.length ? dirs[(Math.random() * dirs.length) | 0] : p.dir; p.plan = { legs: [3 + ((Math.random() * 5) | 0), 2 + ((Math.random() * 4) | 0)], li: 0, sense: Math.random() < 0.5 ? 1 : 3 }; p.plan.left = p.plan.legs[0]; } }
    else if (p.plan) { p.plan.left--; if (p.plan.left <= 0) { p.plan.li++; if (p.plan.li < p.plan.legs.length) { p.dir = (p.dir + p.plan.sense) % 4; p.plan.left = p.plan.legs[p.plan.li]; } else p.plan.homing = true; }
      if (p.plan.homing) { const [hx, hz] = nearestHome(p); let bd = 1e9, bdr = p.dir; for (let d = 0; d < 4; d++) { if (d === (p.dir + 2) % 4 || !ahead(d)) continue; const dd = Math.abs(Math.floor(p.x) + DX[d] + 0.5 - hx) + Math.abs(Math.floor(p.z) + DZ[d] + 0.5 - hz); if (dd < bd) { bd = dd; bdr = d; } } p.dir = bdr; } }
    if (!ahead(p.dir)) { const opts = [(p.dir + 1) % 4, (p.dir + 3) % 4].filter(ahead); p.dir = opts.length ? opts[(Math.random() * opts.length) | 0] : p.dir; }
  }
  const game = AR.make({
    refit: (W) => { if (W && W.cam) fit(W.cam); },
    title: 'Zone Grab', tag: 'Leave your land, draw a loop and come back to claim it. Do not let anyone touch your trail!', opts: [['3 players', 3], ['4 players', 4], ['5 players', 5]], music: 'fast',
    build(n) {
      const scene = new T.Scene(); scene.background = new T.Color(0x141d36); scene.add(new T.HemisphereLight(0xffffff, 0xb0c4de, 1.9)); const cam = new T.OrthographicCamera(-1, 1, 1, -1, 1, 120); fit(cam);
      W = { scene, cam, n, geos: [], mats: [], rms: [], pl: [], own: new Int8Array(N).fill(-1), trail: new Int8Array(N).fill(-1), cnt: new Array(n).fill(0), tl: DUR, tdirty: true }; { const cv = document.createElement('canvas'); cv.width = GW * PX; cv.height = GH * PX; W.cx = cv.getContext('2d'); W.img = W.cx.createImageData(cv.width, cv.height); W.px = W.img.data; W.cv = cv; }
      const tex = new T.CanvasTexture(W.cv); tex.magFilter = T.NearestFilter; tex.minFilter = T.NearestFilter; tex.generateMipmaps = false; W.tex = tex; const fg = new T.PlaneGeometry(GW, GH); fg.rotateX(-PI / 2); const fm = new T.MeshBasicMaterial({ map: tex }); W.geos.push(fg); W.mats.push(fm); scene.add(new T.Mesh(fg, fm));
      for (let i = 0; i < N; i++) paint(i);
      const mine = BH.robots.get(SV.d.equip.robot), others = BH.robots.list.filter((r) => r.id !== mine.id && !r.season).sort(() => Math.random() - 0.5), rg = new T.CircleGeometry(0.5, 14); rg.rotateX(-PI / 2); W.geos.push(rg);
      for (let i = 0; i < n; i++) { const rm = AR.robotMesh(i ? others[i - 1] : mine, 1.1); scene.add(rm.group); W.rms.push(rm); const rmat = new T.MeshBasicMaterial({ color: COL[i], transparent: true, opacity: 0.9, depthWrite: false }); W.mats.push(rmat); const ring = new T.Mesh(rg, rmat); ring.position.y = 0.04; scene.add(ring);
        W.pl.push({ id: i, me: !i, g: rm.group, ring, x: 0, z: 0, dir: 0, cell: 0, trail: [], alive: false, rt: 0, plan: null, face: 0, sp: i ? 4.1 + Math.random() * 0.5 : 4.6 }); }
      W.arrow = new T.Mesh(new T.ConeGeometry(0.22, 0.4, 4), new T.MeshBasicMaterial({ color: 0xffe14a })); W.arrow.rotation.x = PI; W.geos.push(W.arrow.geometry); W.mats.push(W.arrow.material); scene.add(W.arrow);
      const sp = [[4, 4], [27, 13], [27, 4], [4, 13], [15, 9]]; for (let i = 0; i < n; i++) { const p = W.pl[i], [x, z] = sp[i]; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const c = (z + b) * GW + x + a; W.own[c] = i; W.cnt[i]++; paint(c); } p.x = x + 0.5; p.z = z + 0.5; p.dir = x < GW / 2 ? 0 : 2; p.cell = z * GW + x; p.alive = true; }
      W.cx.putImageData(W.img, 0, 0); tex.needsUpdate = true; return W;
    },
    update(Wd, dt, inp) {
      W = Wd; const play = Wd.play && !Wd.over; if (play) Wd.tl -= dt; if (Wd.hitT > 0) Wd.hitT -= dt;
      for (const p of Wd.pl) {
        if (!p.alive) { if (play) { p.rt -= dt; if (p.rt <= 0) respawn(p); } continue; }
        if (p.me && play && inp.m > 0.3) { const nd = Math.abs(inp.x) > Math.abs(inp.z) ? (inp.x > 0 ? 0 : 2) : (inp.z > 0 ? 1 : 3); if (nd !== p.dir && nd !== (p.dir + 2) % 4) { p.dir = nd; if (nd % 2) p.x = Math.floor(p.x) + 0.5; else p.z = Math.floor(p.z) + 0.5; } }
        if (!play) continue; let left = p.sp * dt; while (left > 0 && p.alive) { const s = Math.min(0.35, left); left -= s; const nx = p.x + DX[p.dir] * s, nz = p.z + DZ[p.dir] * s; if (!inb(Math.floor(nx), Math.floor(nz))) { if (!p.me) think(p); else {} break; } p.x = nx; p.z = nz; const i = Math.floor(nz) * GW + Math.floor(nx); if (i !== p.cell) enter(p, i); }
        if (p.alive) { const tf = [Math.PI / 2, 0, -Math.PI / 2, Math.PI][p.dir]; let d = tf - p.face; d = Math.atan2(Math.sin(d), Math.cos(d)); p.face += d * Math.min(1, dt * 16); p.g.position.set(p.x - GW / 2, Math.abs(Math.sin(Wd.t * 12 + p.id)) * 0.05, p.z - GH / 2); p.g.rotation.y = p.face; p.ring.position.set(p.x - GW / 2, 0.04, p.z - GH / 2); }
      }
      const me = Wd.pl[0]; Wd.arrow.visible = me.alive; if (me.alive) Wd.arrow.position.set(me.x - GW / 2, 1.5 + Math.sin(Wd.t * 5) * 0.08, me.z - GH / 2);
      if (Wd.tdirty) { Wd.cx.putImageData(Wd.img, 0, 0); Wd.tex.needsUpdate = true; Wd.tdirty = false; }
      if (Wd.play && Wd.tl <= 0 && !Wd.over) Wd.over = true;
    },
    hud(Wd) { return { time: Math.max(0, Math.ceil(Wd.tl)) + 's', right: '' }; },
    extra(Wd) { const o = Wd.cnt.map((v, i) => [i, v]).sort((a, b) => b[1] - a[1]); return '<div class="tn-score">' + o.map(([i, v]) => `<div><u style="background:${HEXS[i]}"></u>${i ? 'P' + (i + 1) : 'You'} ${Math.round(v / N * 100)}%</div>`).join('') + '</div>' + (Wd.hitT > 0 ? '<div class="tn-msg" style="top:30%;font-size:clamp(30px,8vmin,60px);opacity:1">Oops!</div>' : ''); },
    result(Wd) { const o = Wd.cnt.map((v, i) => [i, v]).sort((a, b) => b[1] - a[1]), pl = o.findIndex((x) => x[0] === 0) + 1, coins = [30, 15, 8, 4, 2][pl - 1]; return { win: pl === 1, title: pl === 1 ? 'You win!' : 'You came ' + pl + (pl === 2 ? 'nd' : pl === 3 ? 'rd' : 'th'), lines: ['You own ' + Math.round(Wd.cnt[0] / N * 100) + '% of the map'], coins }; },
    dispose(Wd) { Wd.geos.forEach((x) => x.dispose()); Wd.mats.forEach((x) => x.dispose()); Wd.rms.forEach((r) => r.dispose()); Wd.tex && Wd.tex.dispose(); },
  });
  BH.zone = { open() { game.open(); }, game };
})(window);
