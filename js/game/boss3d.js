/* 3D BOSS FIGHT: your robot (auto-firing laser gun, big laser, dash) vs one of 5 monster types (recoloured per stage) that uses 3 attacks and spawns minions.
   Built on the shared arena shell. All meshes are simple primitives; bolts/telegraphs are pooled. */
(function (g) {
  const BH = g.BH, T = g.THREE, SV = BH.save, CFG = BH.CONFIG, A = () => BH.audio.sfx, AR = BH.arena, PI = Math.PI, I = (k, c) => BH.icons.html(k, c);
  const HW = 6.6, HD = 3.7, ELEV = 58 * PI / 180;
  const PAL = [0x65c96e, 0x4db6e5, 0xff9f43, 0xb06bff, 0xff5a64, 0xffd43b, 0x39d0c8, 0xff7ab8, 0x9bd13a, 0x5a7bff, 0xe9772b, 0xa04bd9, 0x2fb48a, 0xd94a8c, 0x7ac943, 0x3a8dde, 0xf2c22e, 0xc2543d, 0x6a5bd8, 0x30c6a6];
  const KINDS = [
    { id: 'slime', name: 'Slime King', atk: ['slam', 'volley', 'ring'], mini: 'blob' },
    { id: 'golem', name: 'Stone Golem', atk: ['slam', 'rain', 'ring'], mini: 'cube' },
    { id: 'spider', name: 'Web Spider', atk: ['charge', 'volley', 'rain'], mini: 'flat' },
    { id: 'wyrm', name: 'Fire Wyrm', atk: ['volley', 'beam', 'rain'], mini: 'ember' },
    { id: 'cyclops', name: 'Cyclops', atk: ['beam', 'slam', 'charge'], mini: 'blob' },
  ];
  let curW = 0;
  const rnd = (a, b) => a + Math.random() * (b - a), d2 = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);

  function fit(cam) {
    const up = new T.Vector3(0, Math.cos(ELEV), -Math.sin(ELEV)); let mnR = 1e9, mxR = -1e9, mnU = 1e9, mxU = -1e9;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const hh of [0, 3.6]) { const px = sx * (HW + 0.6), pz = sz * (HD + 0.6), u = up.y * hh + up.z * pz; mnR = Math.min(mnR, px); mxR = Math.max(mxR, px); mnU = Math.min(mnU, u); mxU = Math.max(mxU, u); }
    let cw = mxR - mnR, ch = mxU - mnU; const AS = BH.mgA || 16 / 9; if (cw / ch < AS) cw = ch * AS; else ch = cw / AS; const cR = (mnR + mxR) / 2, cU = (mnU + mxU) / 2;
    cam.position.set(0, Math.sin(ELEV) * 50, Math.cos(ELEV) * 50); cam.lookAt(0, 0, 0); cam.left = cR - cw / 2; cam.right = cR + cw / 2; cam.bottom = cU - ch / 2; cam.top = cU + ch / 2; cam.updateProjectionMatrix();
  }
  const mat = (c) => new T.MeshLambertMaterial({ color: c }), basic = (c, o) => new T.MeshBasicMaterial(Object.assign({ color: c }, o || {}));

  function monster(kind, col, W) { // returns Group, ~2 units tall
    const grp = new T.Group(), body = mat(col), dark = mat(new T.Color(col).multiplyScalar(0.55).getHex()), white = mat(0xffffff), pup = mat(0x1a1030), M = (geo, m, x, y, z) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); grp.add(o); W.geos.push(geo); return o; };
    W.mats.push(body, dark, white, pup);
    const eye = (x, y, z, s) => { M(new T.SphereGeometry(0.2 * s, 10, 8), white, x, y, z); M(new T.SphereGeometry(0.1 * s, 8, 6), pup, x, y, z + 0.15 * s); };
    if (kind === 'slime') { const b = M(new T.SphereGeometry(1, 16, 12), body, 0, 0.8, 0); b.scale.set(1.35, 0.95, 1.25); eye(-0.4, 1.15, 1.0, 1.2); eye(0.4, 1.15, 1.0, 1.2); const gold = mat(0xffcf3f); W.mats.push(gold); for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2; M(new T.ConeGeometry(0.14, 0.4, 5), gold, Math.cos(a) * 0.55, 1.95, Math.sin(a) * 0.45); } M(new T.TorusGeometry(0.55, 0.06, 6, 14), gold, 0, 1.72, 0).rotation.x = PI / 2; }
    else if (kind === 'golem') { M(new T.BoxGeometry(1.7, 1.5, 1.2), body, 0, 1.2, 0); M(new T.BoxGeometry(1, 0.9, 0.9), dark, 0, 2.3, 0.1); for (const s of [-1, 1]) { M(new T.BoxGeometry(0.7, 1.6, 0.7), dark, s * 1.25, 1.2, 0.1); M(new T.BoxGeometry(0.9, 0.7, 0.9), body, s * 1.25, 0.4, 0.15); M(new T.BoxGeometry(0.6, 0.8, 0.6), dark, s * 0.5, 0.4, 0); } const gl = basic(0xffe14a); W.mats.push(gl); M(new T.BoxGeometry(0.22, 0.14, 0.1), gl, -0.25, 2.4, 0.57); M(new T.BoxGeometry(0.22, 0.14, 0.1), gl, 0.25, 2.4, 0.57); M(new T.BoxGeometry(0.5, 0.5, 0.1), gl, 0, 1.4, 0.62); }
    else if (kind === 'spider') { const b = M(new T.SphereGeometry(1, 14, 10), body, 0, 1.0, -0.6); b.scale.set(1.1, 0.9, 1.3); M(new T.SphereGeometry(0.7, 12, 10), dark, 0, 1.0, 0.8); for (const [x, y] of [[-0.25, 1.2], [0.25, 1.2], [-0.45, 1.0], [0.45, 1.0]]) eye(x, y, 1.35, 0.8); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const l = M(new T.CylinderGeometry(0.07, 0.07, 1.8, 5), dark, s * 1.2, 0.7, 0.55 - i * 0.55); l.rotation.z = s * 1.1; l.rotation.y = (i - 1.5) * 0.25 * s; } M(new T.ConeGeometry(0.18, 0.5, 5), mat(0xffffff), 0, 0.35, 1.4); }
    else if (kind === 'wyrm') { for (let i = 0; i < 5; i++) { const r = 0.55 - i * 0.07, s = M(new T.SphereGeometry(r, 10, 8), i % 2 ? dark : body, Math.sin(i * 0.9) * 0.7 * (i ? 1 : 0), 0.9 - i * 0.14, -i * 0.65); s.userData.seg = i; } const h = M(new T.SphereGeometry(0.75, 14, 10), body, 0, 1.2, 0.5); h.scale.set(1, 0.9, 1.2); eye(-0.3, 1.45, 1.15, 0.9); eye(0.3, 1.45, 1.15, 0.9); for (const s of [-1, 1]) { const hn = M(new T.ConeGeometry(0.13, 0.6, 5), mat(0xfff2d0), s * 0.4, 2.0, 0.3); hn.rotation.z = -s * 0.3; const wg = M(new T.BoxGeometry(1.7, 0.08, 1.0), dark, s * 1.3, 1.5, -0.7); wg.rotation.z = s * 0.35; } M(new T.SphereGeometry(0.3, 8, 6), basic(0xff8a2a), 0, 0.95, 1.3); }
    else { const b = M(new T.SphereGeometry(1.15, 16, 12), body, 0, 1.1, 0); M(new T.SphereGeometry(0.62, 14, 10), white, 0, 1.45, 0.78); M(new T.SphereGeometry(0.3, 10, 8), pup, 0, 1.45, 1.28); M(new T.SphereGeometry(0.12, 6, 5), basic(0xffffff), 0.1, 1.55, 1.52); for (const s of [-1, 1]) { const hn = M(new T.ConeGeometry(0.2, 0.7, 6), mat(0xfff2d0), s * 0.6, 2.25, 0); hn.rotation.z = -s * 0.35; M(new T.SphereGeometry(0.32, 8, 6), body, s * 1.15, 0.7, 0.2); M(new T.BoxGeometry(0.4, 0.8, 0.5), dark, s * 0.45, 0.2, 0); } }
    return grp;
  }
  function minion(kind, col, W) {
    const grp = new T.Group(), body = mat(col), white = mat(0xffffff), pup = mat(0x1a1030); W.mats.push(body, white, pup); let geo;
    geo = kind === 'cube' ? new T.BoxGeometry(0.7, 0.6, 0.7) : kind === 'flat' ? new T.SphereGeometry(0.4, 10, 8) : kind === 'ember' ? new T.IcosahedronGeometry(0.38, 0) : new T.SphereGeometry(0.42, 10, 8); W.geos.push(geo);
    const b = new T.Mesh(geo, kind === 'ember' ? basic(0xff8a2a) : body); if (kind === 'ember') W.mats.push(b.material); b.position.y = kind === 'ember' ? 0.9 : 0.4; if (kind === 'flat') b.scale.set(1.3, 0.7, 1.3); grp.add(b);
    const eg = new T.SphereGeometry(0.1, 6, 5), pg = new T.SphereGeometry(0.05, 6, 5); W.geos.push(eg, pg); for (const s of [-1, 1]) { const e = new T.Mesh(eg, white); e.position.set(s * 0.15, b.position.y + 0.1, 0.3); const p = new T.Mesh(pg, pup); p.position.set(s * 0.15, b.position.y + 0.1, 0.37); grp.add(e, p); }
    return grp;
  }

  const game = AR.make({
    refit: (W) => { if (W && W.cam) fit(W.cam); },
    title: 'Boss fight', tag: '', opts: [], btnA: 'BIG<br>LASER', btnB: 'DASH', music: 'boss',
    build(w) {
      const stg = w + 1, kind = KINDS[w % 5], col = PAL[w % PAL.length], scene = new T.Scene(); scene.background = new T.Color(0x2a2150); scene.add(new T.HemisphereLight(0xdfe8ff, 0x6a5aa0, 1.6)); const sun = new T.DirectionalLight(0xffffff, 1.3); sun.position.set(-3, 9, 6); scene.add(sun);
      const cam = new T.OrthographicCamera(-1, 1, 1, -1, 1, 120); fit(cam);
      const Wd = { scene, cam, w, stg, kind, col, n: w, geos: [], mats: [], texs: [], bolts: [], eb: [], tgs: [], mins: [], rings: [], phase2: false, over: false, atkI: 0, cd: 1.3, busy: 0, spawnT: 5, cur: null, dying: 0 };
      curW = w;
      // floor: checker texture
      const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d'); const cl = new T.Color(col).multiplyScalar(0.55), cl2 = new T.Color(col).multiplyScalar(0.4); for (let i = 0; i < 14; i++) for (let j = 0; j < 8; j++) { x.fillStyle = (i + j) & 1 ? '#' + cl.getHexString() : '#' + cl2.getHexString(); x.fillRect(i * 256 / 14, j * 16, 256 / 14 + 1, 17); }
      const tex = new T.CanvasTexture(c); tex.magFilter = T.NearestFilter; Wd.texs.push(tex); const fg = new T.PlaneGeometry(HW * 2 + 0.1, HD * 2 + 0.1); fg.rotateX(-PI / 2); Wd.geos.push(fg); const fm = new T.MeshLambertMaterial({ map: tex }); Wd.mats.push(fm); scene.add(new T.Mesh(fg, fm));
      const eg = new T.BoxGeometry(HW * 2 + 0.6, 0.5, 0.3), eg2 = new T.BoxGeometry(0.3, 0.5, HD * 2 + 0.3), em = mat(0x3a2f6e); Wd.geos.push(eg, eg2); Wd.mats.push(em); for (const s of [-1, 1]) { const a = new T.Mesh(eg, em); a.position.set(0, -0.2, s * (HD + 0.2)); const b = new T.Mesh(eg2, em); b.position.set(s * (HW + 0.2), -0.2, 0); scene.add(a, b); }
      // boss
      const bg = monster(kind.id, col, Wd); bg.scale.setScalar(1.0); scene.add(bg); Wd.boss = { g: bg, x: 0, z: -2.3, hp: 85 + stg * 9, max: 85 + stg * 9, r: 1.5, hit: 0, tx: 0, tz: -2.3, vx: 0, vz: 0, mode: 'idle' }; bg.position.set(0, 0, -2.3);
      // me
      const rb = BH.robots.get(SV.d.equip.robot), rm = AR.robotMesh(rb, 0.95); scene.add(rm.group); Wd.me = { g: rm.group, rm, x: 0, z: 2.4, hp: 4, inv: 0, dash: 0, dcool: 0, big: 0, fire: 0, face: PI, vx: 0, vz: 0, r: 0.4 }; Wd.rm = rm;
      // pools
      const bgm = new T.SphereGeometry(0.13, 6, 5), bm = basic(0x59f3ff), egm = new T.SphereGeometry(0.22, 8, 6), emm = basic(0xff7a3a); Wd.geos.push(bgm, egm); Wd.mats.push(bm, emm);
      for (let i = 0; i < 28; i++) { const m = new T.Mesh(bgm, bm); m.visible = false; scene.add(m); Wd.bolts.push({ m, on: 0, x: 0, z: 0, vx: 0, vz: 0, life: 0 }); }
      for (let i = 0; i < 24; i++) { const m = new T.Mesh(egm, emm); m.visible = false; scene.add(m); Wd.eb.push({ m, on: 0, x: 0, z: 0, vx: 0, vz: 0, life: 0 }); }
      const cg = new T.CircleGeometry(1, 24); cg.rotateX(-PI / 2); const cm = basic(0xff3b3b, { transparent: true, opacity: 0.35, depthWrite: false }); Wd.geos.push(cg); Wd.mats.push(cm);
      for (let i = 0; i < 9; i++) { const m = new T.Mesh(cg, cm); m.visible = false; m.position.y = 0.03; scene.add(m); Wd.tgs.push({ m, on: 0 }); }
      const pg = new T.PlaneGeometry(1, 1); pg.rotateX(-PI / 2); Wd.geos.push(pg); const lm = basic(0xff3b3b, { transparent: true, opacity: 0.35, depthWrite: false }), bmm = basic(0xffe14a, { transparent: true, opacity: 0.85, depthWrite: false }), lzm = basic(0x59f3ff, { transparent: true, opacity: 0.9, depthWrite: false }); Wd.mats.push(lm, bmm, lzm);
      Wd.line = new T.Mesh(pg, lm); Wd.line.visible = false; Wd.line.position.y = 0.04; scene.add(Wd.line); Wd.beam = new T.Mesh(pg, bmm); Wd.beam.visible = false; Wd.beam.position.y = 0.6; scene.add(Wd.beam); Wd.laser = new T.Mesh(pg, lzm); Wd.laser.visible = false; Wd.laser.position.y = 0.6; scene.add(Wd.laser);
      const rg = new T.RingGeometry(0.93, 1, 40); rg.rotateX(-PI / 2); Wd.geos.push(rg); const rmm = basic(0xffffff, { transparent: true, opacity: 0.8, depthWrite: false }); Wd.mats.push(rmm); Wd.ringM = new T.Mesh(rg, rmm); Wd.ringM.visible = false; Wd.ringM.position.y = 0.08; scene.add(Wd.ringM); Wd.ring = null;
      Wd.mmesh = []; return Wd;
    },
    update(Wd, dt, inp) {
      if (Wd.over) return; const me = Wd.me, b = Wd.boss, play = Wd.play, now = Wd.t;
      // ---- me ----
      if (me.inv > 0) me.inv -= dt; if (me.dcool > 0) me.dcool -= dt; if (me.big > 0) me.big -= dt;
      let sp = 3.7; if (me.dash > 0) { me.dash -= dt; sp = 11; }
      if (play && me.hp > 0) { if (inp.b && me.dcool <= 0 && me.dash <= 0) { me.dash = 0.22; me.dcool = 2.2; me.inv = Math.max(me.inv, 0.4); const l = Math.hypot(inp.x, inp.z); me.dx = l > 0.1 ? inp.x / l : Math.sin(me.face); me.dz = l > 0.1 ? inp.z / l : Math.cos(me.face); A().whoosh(); }
        const ax = me.dash > 0 ? me.dx : inp.x * inp.m, az = me.dash > 0 ? me.dz : inp.z * inp.m; me.vx += (ax * sp - me.vx) * Math.min(1, dt * 16); me.vz += (az * sp - me.vz) * Math.min(1, dt * 16); me.x = Math.max(-HW + 0.4, Math.min(HW - 0.4, me.x + me.vx * dt)); me.z = Math.max(-HD + 0.4, Math.min(HD - 0.4, me.z + me.vz * dt)); }
      // aim: nearest minion in range, otherwise the boss
      let tx = b.x, tz = b.z, best = 7.5; for (const m of Wd.mins) if (m.hp > 0) { const d = d2(m.x, m.z, me.x, me.z); if (d < best) { best = d; tx = m.x; tz = m.z; } }
      const adx = tx - me.x, adz = tz - me.z, al = Math.hypot(adx, adz) || 1, aimx = adx / al, aimz = adz / al; if (play && me.hp > 0) { const fa = Math.atan2(aimx, aimz); let d = fa - me.face; d = Math.atan2(Math.sin(d), Math.cos(d)); me.face += d * Math.min(1, dt * 14); }
      me.g.position.set(me.x, 0, me.z); me.g.rotation.y = me.face; me.g.visible = me.inv > 0 && me.dash <= 0 ? Math.floor(now * 20) % 2 === 0 : true; me.g.position.y = Math.abs(Math.sin(now * 12)) * 0.05 * Math.min(1, Math.hypot(me.vx, me.vz) / 2);
      // auto fire
      me.fire -= dt; if (play && me.hp > 0 && b.hp > 0 && me.fire <= 0) { me.fire = 0.2; const bo = Wd.bolts.find((q) => !q.on); if (bo) { bo.on = 1; bo.x = me.x + aimx * 0.5; bo.z = me.z + aimz * 0.5; bo.vx = aimx * 13; bo.vz = aimz * 13; bo.life = 1; bo.m.visible = true; } }
      // big laser
      if (play && inp.a && me.big <= 0 && me.hp > 0 && b.hp > 0) { me.big = 5; Wd.lz = 0.18; Wd.lzx = me.x; Wd.lzz = me.z; Wd.lzdx = aimx; Wd.lzdz = aimz; A().crumble(); const hitLine = (px, pz, r) => { const rx = px - me.x, rz = pz - me.z, along = rx * aimx + rz * aimz, perp = Math.abs(-rx * aimz + rz * aimx); return along > 0 && perp < r + 0.45; }; if (hitLine(b.x, b.z, b.r)) { b.hp -= 8; b.hit = 0.15; } for (const m of Wd.mins) if (m.hp > 0 && hitLine(m.x, m.z, 0.4)) m.hp = 0; }
      if (Wd.lz > 0) { Wd.lz -= dt; const L = Wd.laser; L.visible = Wd.lz > 0; L.position.set(Wd.lzx + Wd.lzdx * 9, 0.6, Wd.lzz + Wd.lzdz * 9); L.scale.set(0.5, 1, 18); L.rotation.y = Math.atan2(Wd.lzdx, Wd.lzdz); } else Wd.laser.visible = false;
      // bolts
      for (const bo of Wd.bolts) if (bo.on) { bo.x += bo.vx * dt; bo.z += bo.vz * dt; bo.life -= dt; bo.m.position.set(bo.x, 0.6, bo.z);
        let hit = false; if (b.hp > 0 && d2(bo.x, bo.z, b.x, b.z) < b.r) { b.hp -= 1; b.hit = 0.1; hit = true; } else for (const m of Wd.mins) if (m.hp > 0 && d2(bo.x, bo.z, m.x, m.z) < 0.5) { m.hp -= 1; m.hit = 0.1; hit = true; break; }
        if (hit || bo.life <= 0 || Math.abs(bo.x) > HW + 1 || Math.abs(bo.z) > HD + 1) { bo.on = 0; bo.m.visible = false; } }
      // ---- boss AI ----
      if (b.hit > 0) b.hit -= dt; const hurt = (n) => { if (me.inv > 0 || me.hp <= 0 || Wd.over) return; me.hp -= n; me.inv = 0.9; A().deny(); if (me.hp <= 0) { Wd.over = true; Wd.win = false; } };
      if (!Wd.phase2 && b.hp < b.max * 0.6 && b.hp > 0) { Wd.phase2 = true; Wd.msgT = 1.6; A().crumble(); }
      const sx = Wd.phase2 ? 0.55 : 0.8;
      if (b.hp > 0 && play) {
        if (Wd.busy > 0) Wd.busy -= dt; else if (!Wd.cur) { Wd.cd -= dt; if (Wd.cd <= 0) startAtk(Wd, Wd.kind.atk[Wd.atkI++ % 3], sx); }
        Wd.spawnT -= dt; if (Wd.spawnT <= 0) { Wd.spawnT = (Wd.phase2 ? 3.8 : 5.5); const alive = Wd.mins.filter((m) => m.hp > 0).length; for (let i = 0; i < 3 && alive + i < (Wd.phase2 ? 7 : 4); i++) { const mg = minion(Wd.kind.mini, Wd.col, Wd); Wd.scene.add(mg); const a = rnd(0, PI * 2); Wd.mins.push({ g: mg, x: b.x + Math.cos(a) * 1.4, z: b.z + 0.6 + Math.sin(a) * 0.5, hp: 2, hit: 0, cd: 0, pop: 0 }); } A().pop(); }
        runAtk(Wd, dt, hurt);
        if (!Wd.cur) { b.tx = Math.sin(now * 0.5) * 3.8; b.tz = -2.4 + Math.sin(now * 0.9) * 0.4; b.x += (b.tx - b.x) * Math.min(1, dt * 1.6); b.z += (b.tz - b.z) * Math.min(1, dt * 1.6); }
      }
      // minions
      for (const m of Wd.mins) { if (m.hp <= 0) { if (m.g.visible) { m.g.scale.multiplyScalar(1 - dt * 9); if (m.g.scale.x < 0.1) m.g.visible = false; } continue; } m.pop = Math.min(1, m.pop + dt * 3); const dx = me.x - m.x, dz = me.z - m.z, l = Math.hypot(dx, dz) || 1, spd = (Wd.kind.mini === 'ember' ? 2.8 : 2.2) * (play ? 1 : 0); m.x += dx / l * spd * dt; m.z += dz / l * spd * dt; m.g.position.set(m.x, Wd.kind.mini === 'ember' ? Math.sin(now * 6 + m.x) * 0.1 : Math.abs(Math.sin(now * 8 + m.z)) * 0.08, m.z); m.g.rotation.y = Math.atan2(dx, dz); m.g.scale.setScalar(m.pop * (m.hit > 0 ? 1.25 : 1)); if (m.hit > 0) m.hit -= dt; m.cd -= dt; if (l < 0.75 && m.cd <= 0 && play) { m.cd = 1; hurt(1); } if (m.hp <= 0) A().coin(); }
      // enemy projectiles
      for (const e of Wd.eb) if (e.on) { e.x += e.vx * dt; e.z += e.vz * dt; e.life -= dt; e.m.position.set(e.x, 0.6, e.z); if (d2(e.x, e.z, me.x, me.z) < 0.55) { e.on = 0; e.m.visible = false; hurt(1); } else if (e.life <= 0 || Math.abs(e.x) > HW + 1.5 || Math.abs(e.z) > HD + 1.5) { e.on = 0; e.m.visible = false; } }
      // boss visuals
      const sq = 1 + Math.sin(now * 3) * 0.02; b.g.position.set(b.x, b.jy || 0, b.z); b.g.scale.set(1 / sq, sq, 1 / sq); b.g.rotation.y = Math.atan2(me.x - b.x, me.z - b.z) * 0.8; if (b.hit > 0) b.g.scale.multiplyScalar(1.05);
      if (Wd.kind.id === 'wyrm') b.g.children.forEach((c) => { if (c.userData.seg != null) c.position.x = Math.sin(now * 2 + c.userData.seg) * 0.5 * (c.userData.seg ? 1 : 0); });
      // win
      if (b.hp <= 0 && !Wd.over) { Wd.dying += dt; b.g.scale.multiplyScalar(Math.max(0.2, 1 - Wd.dying * 0.6)); b.g.rotation.z += dt * 6; for (const m of Wd.mins) m.hp = 0; if (Wd.dying > 1.4) { Wd.over = true; Wd.win = true; } }
      if (Wd.msgT > 0) { Wd.msgT -= dt; }
    },
    hud(Wd) { return { time: Wd.kind.name, right: '<span style="letter-spacing:2px">' + '♥'.repeat(Math.max(0, Wd.me.hp)) + '<span style="opacity:.3">' + '♥'.repeat(Math.max(0, 4 - Wd.me.hp)) + '</span></span>' }; },
    extra(Wd) { return `<div class="tn-hp"><i style="width:${Math.max(0, Wd.boss.hp / Wd.boss.max * 100)}%"></i></div>${Wd.msgT > 0 ? '<div class="tn-msg" style="top:22%;font-size:clamp(28px,7vmin,54px);opacity:1">ANGRY!</div>' : ''}`; },
    view(Wd, dt) { const a = document.querySelector('.arena:not([hidden]) [data-b="a"]'); if (a) a.style.opacity = Wd.me.big > 0 ? 0.45 : 1; const bb = document.querySelector('.arena:not([hidden]) [data-b="b"]'); if (bb) bb.style.opacity = Wd.me.dcool > 0 ? 0.45 : 1; if (Wd.ring) { const r = Wd.ring; Wd.ringM.visible = true; Wd.ringM.position.set(r.x, 0.08, r.z); Wd.ringM.scale.set(r.r, 1, r.r); } else Wd.ringM.visible = false; },
    result(Wd) {
      const w = Wd.w, stg = w + 1; if (!Wd.win) return { win: false, title: 'Boss wins!', lines: ['Try again - dash through the red warnings!'], coins: 0 };
      const first = !SV.d.boss[w], un = []; if (first) { for (const rb of BH.robots.list) if (rb.stage === stg && !SV.has('robots', rb.id)) { SV.own('robots', rb.id); un.push('New robot: ' + rb.name); } for (const th of BH.themes.list) if (th.stage === stg && !SV.has('themes', th.id)) { SV.own('themes', th.id); un.push('New blocks: ' + th.name); } }
      const coins = first ? 40 + stg * 15 : 15, pw = first ? 3 : 1; SV.d.power += pw; SV.d.boss[w] = 1; SV.persist(); return { win: true, title: 'Boss defeated!', lines: [`+${pw} power`].concat(un), coins };
    },
    dispose(Wd) { Wd.geos.forEach((x) => x.dispose()); Wd.mats.forEach((x) => x.dispose()); Wd.texs.forEach((x) => x.dispose()); if (Wd.rm) Wd.rm.dispose(); },
  });

  /* ---- attacks (3 per monster, shared building blocks) ---- */
  function circ(Wd, x, z, r, delay, dur, dmg) { const t = Wd.tgs.find((q) => !q.on); if (!t) return; t.on = 1; t.x = x; t.z = z; t.r = r; t.t = -delay; t.dur = dur; t.dmg = dmg; t.m.visible = false; Wd.circs = Wd.circs || []; if (!Wd.circs.includes(t)) Wd.circs.push(t); }
  function startAtk(Wd, type, sx) {
    const b = Wd.boss, me = Wd.me; Wd.cur = { type, t: 0, hit: 0 }; b.jy = 0;
    if (type === 'slam') { circ(Wd, me.x, me.z, 2.0, 0, 1.0 * sx + 0.2, 1); if (Wd.phase2) circ(Wd, me.x + (Math.random() < 0.5 ? -2.8 : 2.8), me.z, 1.6, 0.25, 1.0, 1); Wd.cur.dur = 1.5; }
    else if (type === 'rain') { const n = Wd.phase2 ? 9 : 6; for (let i = 0; i < n; i++) circ(Wd, Math.max(-HW + 0.8, Math.min(HW - 0.8, me.x + rnd(-3.2, 3.2))), Math.max(-HD + 0.8, Math.min(HD - 0.8, me.z + rnd(-1.8, 1.8))), 1.15, i * 0.22, 0.9, 1); Wd.cur.dur = 0.22 * n + 1.1; }
    else if (type === 'volley') { const n = Wd.phase2 ? 9 : 6, base = Math.atan2(me.x - b.x, me.z - b.z); for (let i = 0; i < n; i++) { const e = Wd.eb.find((q) => !q.on); if (!e) break; const a = base + (i - (n - 1) / 2) * 0.28; e.on = 1; e.x = b.x; e.z = b.z + 0.8; e.vx = Math.sin(a) * 4.6; e.vz = Math.cos(a) * 4.6; e.life = 3.2; e.m.visible = true; } A().whoosh(); Wd.cur.dur = 0.9; }
    else if (type === 'charge') { const dx = me.x - b.x, dz = me.z - b.z, l = Math.hypot(dx, dz) || 1; Wd.cur.dx = dx / l; Wd.cur.dz = dz / l; Wd.cur.dur = 2.0; Wd.cur.wind = 0.9; }
    else if (type === 'beam') { Wd.cur.a = Math.atan2(me.x - b.x, me.z - b.z) - 0.9; Wd.cur.dir = Math.random() < 0.5 ? 1 : -1; if (Wd.cur.dir < 0) Wd.cur.a += 1.8; Wd.cur.dur = 3.4; Wd.cur.wind = 0.8; }
    else if (type === 'ring') { Wd.cur.dur = 2.2; Wd.cur.wind = 0.7; }
  }
  function runAtk(Wd, dt, hurt) {
    const b = Wd.boss, me = Wd.me;
    if (Wd.circs) for (const t of Wd.circs) { if (!t.on) continue; t.t += dt; if (t.t < 0) continue; t.m.visible = true; t.m.position.set(t.x, 0.03, t.z); const k = Math.min(1, t.t / t.dur); t.m.scale.set(t.r * (0.35 + 0.65 * k), 1, t.r * (0.35 + 0.65 * k)); if (t.t >= t.dur) { t.on = 0; t.m.visible = false; if (d2(me.x, me.z, t.x, t.z) < t.r) hurt(t.dmg); A().land(); } }
    const c = Wd.cur; if (!c) { Wd.beam.visible = false; Wd.line.visible = false; return; } c.t += dt; const type = c.type;
    if (type === 'slam') { b.jy = c.t < 0.5 ? c.t * 3 : c.t < 1 ? Math.max(0, (1 - c.t) * 3) : 0; }
    if (type === 'charge') { const L = Wd.line; if (c.t < c.wind) { L.visible = true; L.position.set(b.x + c.dx * 8, 0.04, b.z + c.dz * 8); L.scale.set(1.4, 1, 16); L.rotation.y = Math.atan2(c.dx, c.dz); } else { L.visible = false; const sp = c.t < c.wind + 0.55 ? 13 : 0; b.x = Math.max(-HW + 1, Math.min(HW - 1, b.x + c.dx * sp * dt)); b.z = Math.max(-HD + 0.8, Math.min(HD - 0.5, b.z + c.dz * sp * dt)); if (sp && d2(b.x, b.z, me.x, me.z) < 1.25) hurt(1); } }
    if (type === 'beam') { const B = Wd.beam; if (c.t < c.wind) { Wd.line.visible = true; Wd.line.position.set(b.x + Math.sin(c.a) * 8, 0.04, b.z + Math.cos(c.a) * 8); Wd.line.scale.set(0.35, 1, 16); Wd.line.rotation.y = c.a; B.visible = false; } else { Wd.line.visible = false; c.a += c.dir * dt * (Wd.phase2 ? 1.1 : 0.85); B.visible = true; B.position.set(b.x + Math.sin(c.a) * 8, 0.6, b.z + Math.cos(c.a) * 8); B.scale.set(0.7, 1, 16); B.rotation.y = c.a; const ax = Math.sin(c.a), az = Math.cos(c.a), rx = me.x - b.x, rz = me.z - b.z, al = rx * ax + rz * az, pp = Math.abs(-rx * az + rz * ax); if (al > 0 && pp < 0.6) hurt(1); } }
    if (type === 'ring') { if (c.t < c.wind) { Wd.ring = null; } else { const r = (c.t - c.wind) * 5.5; Wd.ring = { x: b.x, z: b.z, r }; const d = d2(me.x, me.z, b.x, b.z); if (Math.abs(d - r) < 0.45) hurt(1); if (r > 12) Wd.ring = null; } }
    if (c.t >= c.dur) { Wd.cur = null; Wd.beam.visible = false; Wd.line.visible = false; Wd.ring = null; b.jy = 0; Wd.cd = (Wd.phase2 ? 0.45 : 0.95) + Math.random() * 0.4; }
  }
  function open(w) { game.open(); game.start(Math.max(0, Math.min(CFG.worlds.length - 1, w | 0))); }
  BH.boss3d = { open, game };
  BH.mini = { state: () => null, boss: open, bindCv() {}, stop() {} };
})(window);
