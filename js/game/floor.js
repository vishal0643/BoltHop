/* COLOR FLOOR: run over tiles to paint them your colour for 60 s; most tiles wins. 3-5 players (bots), pillars, DASH button. */
(function (g) {
  const BH = g.BH, T = g.THREE, SV = BH.save, A = () => BH.audio.sfx, AR = BH.arena, PI = Math.PI, GW = 14, GH = 8, DUR = 60, ELEV = 68 * PI / 180;
  const COL = [0x4db6e5, 0xff4fa3, 0x65c96e, 0xffd43b, 0xb06bff], HEXS = COL.map((c) => '#' + c.toString(16).padStart(6, '0'));
  const PIL = [[3, 2], [10, 2], [3, 5], [10, 5], [6, 3], [7, 4]];
  function fit(cam) {
    const up = new T.Vector3(0, Math.cos(ELEV), -Math.sin(ELEV)); let mnR = 1e9, mxR = -1e9, mnU = 1e9, mxU = -1e9;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const hh of [0, 1.4]) { const px = sx * GW / 2, pz = sz * GH / 2, u = up.y * hh + up.z * pz; mnR = Math.min(mnR, px); mxR = Math.max(mxR, px); mnU = Math.min(mnU, u); mxU = Math.max(mxU, u); }
    mnR -= 0.4; mxR += 0.4; mnU -= 0.4; mxU += 0.4; let cw = mxR - mnR, ch = mxU - mnU; const AS = BH.mgA || 16 / 9; if (cw / ch < AS) cw = ch * AS; else ch = cw / AS; const cR = (mnR + mxR) / 2, cU = (mnU + mxU) / 2;
    cam.position.set(0, Math.sin(ELEV) * 50, Math.cos(ELEV) * 50); cam.lookAt(0, 0, 0); cam.left = cR - cw / 2; cam.right = cR + cw / 2; cam.bottom = cU - ch / 2; cam.top = cU + ch / 2; cam.updateProjectionMatrix();
  }
  const cellOf = (x, z) => { const i = Math.floor(x + GW / 2), j = Math.floor(z + GH / 2); return i < 0 || j < 0 || i >= GW || j >= GH ? -1 : j * GW + i; };
  const cx = (i) => (i % GW) - GW / 2 + 0.5, cz = (i) => ((i / GW) | 0) - GH / 2 + 0.5, isPil = (i) => PIL.some(([a, b]) => b * GW + a === i);
  const game = AR.make({
    refit: (W) => { if (W && W.cam) fit(W.cam); },
    title: 'Color Floor', tag: 'Run over tiles to paint them. Most tiles after 60 seconds wins! DASH to move fast.', opts: [['3 players', 3], ['4 players', 4], ['5 players', 5]], btnA: 'DASH', music: 'fast',
    build(n) {
      const scene = new T.Scene(); scene.background = new T.Color(0x86d4ff); scene.add(new T.HemisphereLight(0xe6f6ff, 0x8aa0c0, 1.6)); const sun = new T.DirectionalLight(0xffffff, 1.2); sun.position.set(-4, 10, 6); scene.add(sun);
      const cam = new T.OrthographicCamera(-1, 1, 1, -1, 1, 120); fit(cam), W = { scene, cam, n, geos: [], mats: [], rms: [], pl: [], own: new Int8Array(GW * GH).fill(-1), cnt: new Array(n).fill(0), tl: DUR };
      const tg = new T.RoundedBoxGeometry(0.94, 0.3, 0.94, 2, 0.07); tg.translate(0, -0.15, 0); const tm = new T.MeshLambertMaterial({ color: 0xffffff }); W.geos.push(tg); W.mats.push(tm);
      const im = new T.InstancedMesh(tg, tm, GW * GH), m4 = new T.Matrix4(), c = new T.Color(); W.im = im;
      for (let i = 0; i < GW * GH; i++) { m4.makeScale(1, 1, 1); m4.setPosition(cx(i), 0, cz(i)); im.setMatrixAt(i, m4); c.setHex(((i % GW) + ((i / GW) | 0)) & 1 ? 0xeef3fb : 0xdde6f4); im.setColorAt(i, c); } im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; im.frustumCulled = false; scene.add(im);
      const pg = new T.CylinderGeometry(0.34, 0.38, 0.9, 10), pm = new T.MeshLambertMaterial({ color: 0xff6b6b }); W.geos.push(pg); W.mats.push(pm); for (const [a, b] of PIL) { const m = new T.Mesh(pg, pm); m.position.set(a - GW / 2 + 0.5, 0.45, b - GH / 2 + 0.5); scene.add(m); }
      const mine = BH.robots.get(SV.d.equip.robot), others = BH.robots.list.filter((r) => r.id !== mine.id && !r.season).sort(() => Math.random() - 0.5), rg = new T.CircleGeometry(0.4, 14); rg.rotateX(-PI / 2); W.geos.push(rg);
      const starts = [[-5, -2.5], [5, 2.5], [5, -2.5], [-5, 2.5], [0, 0.4]];
      for (let i = 0; i < n; i++) { const rm = AR.robotMesh(i ? others[i - 1] : mine, 0.8); scene.add(rm.group); W.rms.push(rm); const ringM = new T.MeshBasicMaterial({ color: COL[i], transparent: true, opacity: 0.8, depthWrite: false }); W.mats.push(ringM); const ring = new T.Mesh(rg, ringM); ring.position.y = 0.03; scene.add(ring);
        W.pl.push({ me: !i, g: rm.group, ring, x: starts[i][0], z: starts[i][1], vx: 0, vz: 0, face: 0, dash: 0, dc: 0, ai: { t: 0, dx: 0, dz: 0 }, sp: i ? 2.7 + Math.random() * 0.4 : 3.4 }); }
      W.arrow = new T.Mesh(new T.ConeGeometry(0.2, 0.35, 4), new T.MeshBasicMaterial({ color: 0xffe14a })); W.arrow.rotation.x = PI; W.geos.push(W.arrow.geometry); W.mats.push(W.arrow.material); scene.add(W.arrow);
      return W;
    },
    update(W, dt, inp) {
      const play = W.play && !W.over; if (play) W.tl -= dt; const im = W.im, c = new T.Color(); let dirty = false;
      for (let k = 0; k < W.n; k++) { const p = W.pl[k]; let tx = 0, tz = 0; if (play) { if (p.me) { tx = inp.x * inp.m; tz = inp.z * inp.m; if (inp.a && p.dc <= 0) { p.dash = 0.35; p.dc = 2.5; A().whoosh(); } } else { ai(W, p, dt); tx = p.ai.dx; tz = p.ai.dz; if (p.dc <= 0 && Math.random() < dt * 0.2) { p.dash = 0.3; p.dc = 3; } } }
        if (p.dc > 0) p.dc -= dt; let sp = p.sp; if (p.dash > 0) { p.dash -= dt; sp *= 1.9; } p.vx += (tx * sp - p.vx) * Math.min(1, dt * 12); p.vz += (tz * sp - p.vz) * Math.min(1, dt * 12);
        let nx = p.x + p.vx * dt, nz = p.z + p.vz * dt; nx = Math.max(-GW / 2 + 0.4, Math.min(GW / 2 - 0.4, nx)); nz = Math.max(-GH / 2 + 0.4, Math.min(GH / 2 - 0.4, nz));
        for (const [a, b] of PIL) { const px = a - GW / 2 + 0.5, pz = b - GH / 2 + 0.5, dx = nx - px, dz = nz - pz, d = Math.hypot(dx, dz); if (d < 0.75 && d > 0.001) { nx = px + dx / d * 0.75; nz = pz + dz / d * 0.75; } }
        for (const q of W.pl) if (q !== p) { const dx = nx - q.x, dz = nz - q.z, d = Math.hypot(dx, dz); if (d < 0.6 && d > 0.001) { nx += dx / d * (0.6 - d) * 0.5; nz += dz / d * (0.6 - d) * 0.5; } } p.x = nx; p.z = nz;
        if (play) { const i = cellOf(p.x, p.z); if (i >= 0 && W.own[i] !== k && !isPil(i)) { if (W.own[i] >= 0) W.cnt[W.own[i]]--; W.own[i] = k; W.cnt[k]++; c.setHex(COL[k]); im.setColorAt(i, c); dirty = true; if (p.me) A().tick(); } }
        const sp2 = Math.hypot(p.vx, p.vz); if (sp2 > 0.4) { const fa = Math.atan2(p.vx, p.vz); let d = fa - p.face; d = Math.atan2(Math.sin(d), Math.cos(d)); p.face += d * Math.min(1, dt * 14); }
        p.g.position.set(p.x, Math.abs(Math.sin(W.t * 11 + k)) * 0.06 * Math.min(1, sp2 / 2), p.z); p.g.rotation.y = p.face; p.ring.position.x = p.x; p.ring.position.z = p.z; }
      const me = W.pl[0]; W.arrow.position.set(me.x, 1.5 + Math.sin(W.t * 5) * 0.08, me.z); if (dirty) im.instanceColor.needsUpdate = true;
      if (W.play && W.tl <= 0 && !W.over) { W.over = true; }
    },
    hud(W) { return { time: Math.max(0, Math.ceil(W.tl)) + 's', right: '' }; },
    extra(W) { const tot = GW * GH - PIL.length, o = W.cnt.map((v, i) => [i, v]).sort((a, b) => b[1] - a[1]); return '<div class="tn-score">' + o.map(([i, v]) => `<div><u style="background:${HEXS[i]}"></u>${i ? 'P' + (i + 1) : 'You'} ${Math.round(v / tot * 100)}%</div>`).join('') + '</div>'; },
    result(W) { const o = W.cnt.map((v, i) => [i, v]).sort((a, b) => b[1] - a[1]), pl = o.findIndex((x) => x[0] === 0) + 1, tot = GW * GH - PIL.length, coins = [25, 12, 6, 3, 2][pl - 1]; return { win: pl === 1, title: pl === 1 ? 'You win!' : 'You came ' + pl + (pl === 2 ? 'nd' : pl === 3 ? 'rd' : 'th'), lines: ['You painted ' + Math.round(W.cnt[0] / tot * 100) + '% of the floor'], coins }; },
    dispose(W) { W.geos.forEach((x) => x.dispose()); W.mats.forEach((x) => x.dispose()); W.rms.forEach((r) => r.dispose()); W.im && W.im.dispose(); },
  });
  let W;
  function ai(W, p, dt) { // head for the nearest tile that is not mine; avoid walls/pillars; small randomness
    const a = p.ai; a.t -= dt; if (a.t > 0) return; a.t = 0.25 + Math.random() * 0.2; const k = W.pl.indexOf(p); let best = 1e9, bx = 0, bz = 0;
    for (let n = 0; n < 14; n++) { const i = (Math.random() * GW * GH) | 0; if (W.own[i] === k || isPil(i)) continue; const d = Math.hypot(cx(i) - p.x, cz(i) - p.z) + Math.random() * 1.5; if (d < best) { best = d; bx = cx(i); bz = cz(i); } }
    let dx = bx - p.x, dz = bz - p.z; const l = Math.hypot(dx, dz) || 1; a.dx = dx / l; a.dz = dz / l;
  }
  BH.floor = { open() { game.open(); }, game };
})(window);
