/* 3D scene: renderer, 3/4 camera, board objects, lazy robots + block themes, effects, clouds. No game rules here. */
(function (g) {
  const BH = g.BH = g.BH || {}, T = g.THREE, LG = BH.logic, CFG = BH.CONFIG;
  const PI = Math.PI, TAU = PI * 2, MAXN = LG.MAXN;
  const AZ = 0, ELEV = 55 * PI / 180, sinA = Math.sin(AZ), cosA = Math.cos(AZ), sinE = Math.sin(ELEV), cosE = Math.cos(ELEV);
  // camera basis: c = towards camera, r = screen right, u = screen up
  const C = [sinA * cosE, sinE, cosA * cosE], R = [cosA, 0, -sinA], U = [-sinA * sinE, cosE, -cosA * sinE];
  const S = BH.scene = { AZ, ELEV, rover: null, vStep: 0, batLocked: false };
  let renderer, scene, camera, appEl, canvas, W = 1, H = 1;
  const tiles = [], tAnim = new Float32Array(MAXN).fill(1);
  S.tAnim = tAnim; S.tiles = tiles;

  /* ---- arrows drawn to match the camera: degrees clockwise from screen-up for each move direction ---- */
  S.dirAngles = () => LG.DX.map((dx, i) => { const dz = LG.DZ[i], sx = dx * R[0] + dz * R[2], sy = dx * U[0] + dz * U[2]; return Math.atan2(sx, sy) * 180 / PI; });

  const L$ = (hex, o) => new T.MeshLambertMaterial(Object.assign({ color: hex }, o || {}));
  const mats = {};
  function init(cv, app) {
    canvas = cv; appEl = app;
    renderer = new T.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'low-power', stencil: false }); renderer.outputColorSpace = T.SRGBColorSpace;
    scene = new T.Scene(); camera = new T.OrthographicCamera(-5, 5, 5, -5, 0.1, 140); camera.position.set(C[0] * 50, C[1] * 50, C[2] * 50); camera.lookAt(0, 0, 0);
    scene.add(new T.HemisphereLight(0xdff2ff, 0x7aa684, 1.45)); const sun = new T.DirectionalLight(0xffffff, 1.9); sun.position.set(-5, 10, 6); scene.add(sun);
    S.scene = scene; S.camera = camera; S.renderer = renderer;
    buildMaterials(); buildTiles(); buildBattery(); buildObjects(); buildClouds(); buildFx();
    S.rig = { rover: new T.Group(), roverIn: new T.Group() }; S.rig.rover.add(S.rig.roverIn); S.rig.rover.scale.setScalar(0.86); scene.add(S.rig.rover);
    S.rig.blob = new T.Mesh(gBlob, matBlob); S.rig.blob.renderOrder = 1; scene.add(S.rig.blob); S.rover = S.rig.rover;
    S.setWorld(0);
  }
  S.init = init;

  /* ---- materials, geometry: each block is ONE mesh (slab + earth merged), textured from one small shared atlas ---- */
  let matStone, matSpring, gBlob, matBlob, matTile, matCrack, gCrack, atlasCv, atlasTex, curThemeId = '', tileGeo = [];
  const CELL = { A: 0, B: 1, AMBER: 2, GOAL: 3, PORTAL: 4 };
  const cellRect = (k) => (k < 4 ? [k * 0.25, 0.5] : [0.5, 0]); // [u0, v0] of a 64px cell (0.25 x 0.5 of the atlas)
  function mkTileGeo(cell) {
    const slab = new T.RoundedBoxGeometry(0.94, 0.22, 0.94, 1, 0.07), earth = new T.RoundedBoxGeometry(0.86, 0.7, 0.86, 1, 0.06); slab.translate(0, -0.11, 0); earth.translate(0, -0.57, 0);
    const [u0, v0] = cellRect(cell);
    const map = (g, top) => { const n = g.attributes.normal, uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) { if (top && n.getY(i) > 0.35) uv.setXY(i, u0 + 0.01 + uv.getX(i) * 0.23, v0 + 0.01 + uv.getY(i) * 0.48); else uv.setXY(i, top ? 0.125 : 0.375, 0.25); } };
    map(slab, true); map(earth, false); const m = T.mergeGeometries([slab, earth]); slab.dispose(); earth.dispose(); return m;
  }
  function buildMaterials() {
    gCrack = new T.PlaneGeometry(0.82, 0.82); gCrack.rotateX(-PI / 2); gBlob = new T.CircleGeometry(0.34, 14); gBlob.rotateX(-PI / 2);
    atlasCv = document.createElement('canvas'); atlasCv.width = 256; atlasCv.height = 128; atlasTex = new T.CanvasTexture(atlasCv); atlasTex.colorSpace = T.SRGBColorSpace; atlasTex.generateMipmaps = false; atlasTex.minFilter = T.LinearFilter;
    matTile = new T.MeshLambertMaterial({ color: 0xffffff, map: atlasTex }); for (let k = 0; k < 5; k++) tileGeo.push(mkTileGeo(k));
    matBlob = new T.MeshBasicMaterial({ color: 0x0b2a4a, transparent: true, opacity: 0.22, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); let sd = 7; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647; const lines = [];
    for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + r() * .5, pts = [[64, 64]]; let px = 64, py = 64; for (let j = 0; j < 4; j++) { const aa = a + (r() - .5) * 1.1, d = 14 + r() * 8; px += Math.cos(aa) * d; py += Math.sin(aa) * d; pts.push([px, py]); } lines.push(pts); }
    x.lineJoin = x.lineCap = 'round'; for (const [w, col] of [[7, 'rgba(255,226,110,.75)'], [3, '#6e3207']]) { x.lineWidth = w; x.strokeStyle = col; for (const p of lines) { x.beginPath(); x.moveTo(p[0][0], p[0][1]); for (let i = 1; i < p.length; i++) x.lineTo(p[i][0], p[i][1]); x.stroke(); } }
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = T.LinearFilter; matCrack = new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    { /* decoration plates for the special blocks: stone (extra hop) and spring (bounce) */
      const mk = (draw) => { const cv = document.createElement('canvas'); cv.width = cv.height = 128; draw(cv.getContext('2d')); const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; tx.generateMipmaps = false; tx.minFilter = T.LinearFilter; return new T.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }); };
      const rr = (c, x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
      matStone = mk((c) => { rr(c, 6, 6, 116, 116, 22); const g = c.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, '#b7bfcc'); g.addColorStop(1, '#6f7a90'); c.fillStyle = g; c.fill(); c.lineWidth = 6; c.strokeStyle = '#4a5368'; c.stroke(); c.fillStyle = '#4a5368'; for (const [x, y] of [[24, 24], [104, 24], [24, 104], [104, 104]]) { c.beginPath(); c.arc(x, y, 6, 0, 6.3); c.fill(); } c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 5; c.beginPath(); c.moveTo(24, 50); c.lineTo(60, 40); c.lineTo(90, 52); c.stroke(); c.strokeStyle = 'rgba(40,50,70,.5)'; c.lineWidth = 4; c.beginPath(); c.moveTo(40, 96); c.lineTo(70, 84); c.lineTo(98, 92); c.stroke(); });
      matSpring = mk((c) => { rr(c, 6, 6, 116, 116, 22); const g = c.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, '#9af0a6'); g.addColorStop(1, '#3fb85a'); c.fillStyle = g; c.fill(); c.lineWidth = 6; c.strokeStyle = '#1f7a38'; c.stroke(); c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = '#fff'; c.lineWidth = 11; for (const dy of [-16, 14]) { c.beginPath(); c.moveTo(36, 70 + dy); c.lineTo(64, 44 + dy); c.lineTo(92, 70 + dy); c.stroke(); } c.strokeStyle = '#1f7a38'; c.lineWidth = 5; c.beginPath(); c.arc(64, 64, 46, 0, 6.3); c.stroke(); });
    }
    S.setTheme(BH.save.d.equip.theme);
  }
  /* theme change = redraw ONE 256x128 atlas (only the equipped theme exists in memory) */
  S.setTheme = (id) => {
    const th = BH.themes.get(id); if (th.id === curThemeId) return; curThemeId = th.id; const c = atlasCv.getContext('2d'), tmp = document.createElement('canvas'); tmp.width = tmp.height = 64; const tc = tmp.getContext('2d');
    for (let v = 0; v < 2; v++) { BH.themes.draw(tc, th, v, 64); c.drawImage(tmp, v * 64, 0); }
    const fill = (k, a, b, line) => { const x = k < 4 ? k * 64 : 128, y = k < 4 ? 0 : 64, g = c.createLinearGradient(x, y, x, y + 64); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.fillRect(x, y, 64, 64); if (line) { c.strokeStyle = line; c.lineWidth = 4; c.strokeRect(x + 6, y + 6, 52, 52); } };
    fill(2, '#ffd36a', '#ff9f2e', 'rgba(255,255,255,.45)'); fill(3, '#f1f8ff', '#bcd2e8', 'rgba(70,110,160,.35)'); fill(4, '#7c89ad', '#515f86', 'rgba(255,255,255,.3)');
    c.fillStyle = th.a; c.fillRect(0, 64, 64, 64); c.fillStyle = th.side; c.fillRect(64, 64, 64, 64); atlasTex.needsUpdate = true; if (S.matEarthPrev) S.matEarthPrev = null;
  };
  S.drawThemePreview = (cv, id) => { const th = BH.themes.get(id), c = cv.getContext('2d'), n = cv.width / 2, t = document.createElement('canvas'); t.width = t.height = 64; const tc = t.getContext('2d');
    for (let v = 0; v < 2; v++) { BH.themes.draw(tc, th, v, 64); c.drawImage(t, 0, 0, 64, 64, v * n, 0, n, n); c.drawImage(t, 0, 0, 64, 64, (1 - v) * n, n, n, n); } };

  function buildTiles() {
    const root = new T.Group(); scene.add(root);
    for (let i = 0; i < MAXN; i++) { const gr = new T.Group(), top = new T.Mesh(tileGeo[0], matTile), crack = new T.Mesh(gCrack, matCrack);
      crack.position.y = 0.004; crack.visible = false; const deco = new T.Mesh(gCrack, matStone); deco.position.y = 0.007; deco.visible = false; deco.scale.setScalar(1.04); top.userData.idx = i; gr.add(top, crack, deco); gr.visible = false; root.add(gr); tiles.push({ g: gr, top, crack, deco, dk: 0, gx: 0, gz: 0, cell: 0 }); }
  }
  S.setTile = (L, i, hp) => {
    const t = tiles[i]; if (hp <= 0) { t.g.visible = false; return; } t.g.visible = true; let cell;
    if (L.kind[i] === LG.K_PORTAL) cell = CELL.PORTAL; else if (i === L.goal && hp === 2) cell = CELL.GOAL; else if (hp === 1) cell = CELL.AMBER; else cell = (t.gx + t.gz) & 1;
    if (cell !== t.cell) { t.cell = cell; t.top.geometry = tileGeo[cell]; } t.crack.visible = hp === 1 && cell === CELL.AMBER;
    { const dk = L.kind[i] === LG.K_SPRING ? 2 : (L.hp[i] === 3 && hp === 3 ? 1 : 0); t.deco.visible = dk > 0; if (dk && t.dk !== dk) { t.dk = dk; t.deco.material = dk === 1 ? matStone : matSpring; } }
  };
  S.cx = (L, gx) => gx - (L.w - 1) / 2; S.cz = (L, gz) => gz - (L.h - 1) / 2;
  S.cellX = (L, i) => (i % L.w) - (L.w - 1) / 2; S.cellZ = (L, i) => ((i / L.w) | 0) - (L.h - 1) / 2;

  /* ---- lazy robot builder: only the equipped robot has geometry/materials ---- */
  let curRobot = null, robotId = '';
  function buildRobot(sp) {
    const grp = new T.Group(), ms = [], gs = []; const M = (h) => { const m = L$(h); ms.push(m); return m; }, MB = (h, o) => { const m = new T.MeshBasicMaterial(Object.assign({ color: h }, o || {})); ms.push(m); return m; }, G = (x) => (gs.push(x), x);
    const body = M(sp.body), trim = M(sp.trim), dark = M(0x3b4560), visor = M(sp.visor), eye = MB(sp.eye), panel = MB(sp.trim);
    const add = (geo, mat, x, y, z, p) => { const m = new T.Mesh(G(geo), mat); m.position.set(x, y, z); (p || grp).add(m); return m; };
    const rbx = (w, h, d, r, mat, x, y, z, p) => add(new T.RoundedBoxGeometry(w, h, d, r >= 0.09 ? 3 : 2, r), mat, x, y, z, p);
    const parts = { eyeL: null, eyeR: null, wobble: null, spin: null };
    if (sp.tread === 'tread') { for (const s of [-1, 1]) { rbx(0.17, 0.22, 0.6, 0.07, dark, s * 0.27, 0.11, 0); for (const z of [-0.18, 0.18]) { const h = add(new T.CylinderGeometry(0.055, 0.055, 0.19, 8), trim, s * 0.27, 0.11, z); h.rotation.z = PI / 2; } } }
    else if (sp.tread === 'wheel') { rbx(0.5, 0.1, 0.46, 0.04, dark, 0, 0.16, 0); for (const s of [-1, 1]) for (const z of [-0.17, 0.17]) { const w = add(new T.CylinderGeometry(0.15, 0.15, 0.1, 12), dark, s * 0.28, 0.15, z); w.rotation.z = PI / 2; const h = add(new T.CylinderGeometry(0.06, 0.06, 0.12, 8), trim, s * 0.28, 0.15, z); h.rotation.z = PI / 2; } }
    else if (sp.tread === 'none') { }
    else { const d = add(new T.CylinderGeometry(0.3, 0.24, 0.12, 16), trim, 0, 0.1, 0); const gl = add(new T.CircleGeometry(0.34, 16), MB(0x7affff, { transparent: true, opacity: 0.35, blending: T.AdditiveBlending, depthWrite: false }), 0, 0.02, 0); gl.rotation.x = -PI / 2; }
    rbx(0.46, 0.34, 0.4, 0.1, body, 0, 0.36, 0); add(new T.BoxGeometry(0.2, 0.09, 0.02), panel, 0, 0.34, 0.205);
    if (sp.tread !== 'hover') for (const s of [-1, 1]) rbx(0.1, 0.1, 0.12, 0.04, body, s * 0.3, 0.42, 0.04);
    rbx(0.68, 0.46, 0.52, 0.16, body, 0, 0.8, 0); rbx(0.54, 0.3, 0.1, 0.09, visor, 0, 0.8, 0.25);
    parts.eyeL = add(new T.SphereGeometry(0.055, 12, 8), eye, -0.1, 0.81, 0.3); parts.eyeR = add(new T.SphereGeometry(0.055, 12, 8), eye, 0.1, 0.81, 0.3); parts.eyeL.scale.z = parts.eyeR.scale.z = 0.5; { const gl = MB(0xffffff, { transparent: true, opacity: 0.55 }); const g1 = add(new T.SphereGeometry(0.02, 6, 4), gl, -0.115, 0.835, 0.322), g2 = add(new T.SphereGeometry(0.02, 6, 4), gl, 0.085, 0.835, 0.322); add(new T.BoxGeometry(0.4, 0.025, 0.01), gl, 0, 0.93, 0.252).rotation.z = 0.04; }
    if (!['ears', 'horns', 'headphones', 'headset', 'cat', 'bunny', 'imp'].includes(sp.hat)) for (const s of [-1, 1]) { const e = add(new T.CylinderGeometry(0.1, 0.1, 0.07, 10), trim, s * 0.36, 0.8, 0); e.rotation.z = PI / 2; }
    if (sp.scarf) { const sc = M(sp.scarf); const t = add(new T.TorusGeometry(0.26, 0.07, 6, 14), sc, 0, 0.56, 0); t.rotation.x = PI / 2; add(new T.BoxGeometry(0.1, 0.22, 0.04), sc, 0.16, 0.44, 0.22); }
    const hat = new T.Group(); hat.position.set(0, 1.03, 0); grp.add(hat); parts.wobble = hat; const H2 = (geo, mat, x, y, z) => add(geo, mat, x, y, z, hat);
    switch (sp.hat) {
      case 'none': { H2(new T.CylinderGeometry(0.016, 0.016, 0.2, 6), dark, 0.14, 0.1, 0); H2(new T.SphereGeometry(0.05, 8, 6), M(0xff9a2e), 0.14, 0.22, 0); hat.position.x = 0; break; }
      case 'antenna': { H2(new T.CylinderGeometry(0.016, 0.016, 0.2, 6), dark, 0.0, 0.1, 0); H2(new T.SphereGeometry(0.06, 10, 8), M(sp.ball || sp.trim), 0, 0.23, 0); break; }
      case 'star': { const sh = new T.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + PI / 2, r = i % 2 ? 0.07 : 0.16; i ? sh.lineTo(Math.cos(a) * r, Math.sin(a) * r) : sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); } sh.closePath(); H2(new T.ExtrudeGeometry(sh, { depth: 0.06, bevelEnabled: false }), MB(0xffd23d), 0, 0.2, -0.03); break; }
      case 'cat': { for (const s of [-1, 1]) { const c = add(new T.ConeGeometry(0.15, 0.3, 4), trim, s * 0.24, 1.14, 0); c.rotation.z = -s * 0.25; add(new T.ConeGeometry(0.08, 0.2, 4), M(0xff8ad8), s * 0.24, 1.12, 0.05).rotation.z = -s * 0.25; } break; }
      case 'bunny': { for (const s of [-1, 1]) { const e = add(new T.CapsuleGeometry(0.07, 0.34, 4, 8), body, s * 0.17, 1.25, 0); e.rotation.z = -s * 0.12; const i2 = add(new T.CapsuleGeometry(0.035, 0.26, 3, 6), M(0xff9ac8), s * 0.17, 1.25, 0.04); i2.rotation.z = -s * 0.12; } break; }
      case 'headphones': case 'headset': { const hm = sp.hat === 'headset' ? MB(0xb45cff) : M(sp.trim); for (const s of [-1, 1]) { const e = add(new T.CylinderGeometry(0.14, 0.14, 0.1, 14), hm, s * 0.37, 0.8, 0); e.rotation.z = PI / 2; } const b = add(new T.TorusGeometry(0.37, 0.035, 6, 20, PI), hm, 0, 0.8, 0); b.rotation.z = 0; if (sp.hat === 'headset') { const mic = add(new T.CylinderGeometry(0.015, 0.015, 0.22, 5), hm, 0.34, 0.66, 0.18); mic.rotation.x = 1; } break; }
      case 'police': { const bl = M(sp.trim); H2(new T.CylinderGeometry(0.3, 0.34, 0.16, 14), bl, 0, 0.08, 0); const vz = H2(new T.BoxGeometry(0.42, 0.03, 0.2), dark, 0, 0.0, 0.26); H2(new T.CylinderGeometry(0.07, 0.07, 0.03, 8), MB(0xffd23d), 0, 0.12, 0.3).rotation.x = PI / 2; break; }
      case 'knight': { const st = M(0xb9c3d6); H2(new T.SphereGeometry(0.4, 12, 8, 0, TAU, 0, PI * 0.55), st, 0, -0.02, 0); H2(new T.BoxGeometry(0.62, 0.04, 0.04), M(0x8a96ad), 0, 0.02, 0.36); const pl = H2(new T.ConeGeometry(0.07, 0.34, 6), M(0xe8333f), -0.06, 0.38, -0.1); pl.rotation.z = 0.5; break; }
      case 'wizard': { const pm = M(sp.trim); const c = H2(new T.ConeGeometry(0.3, 0.6, 12), pm, 0, 0.3, 0); c.rotation.z = -0.15; H2(new T.CylinderGeometry(0.46, 0.46, 0.04, 16), pm, 0, 0.0, 0); H2(new T.SphereGeometry(0.05, 6, 5), MB(0xffd23d), 0.02, 0.2, 0.28); break; }
      case 'chef': { const w = M(0xffffff); H2(new T.CylinderGeometry(0.24, 0.26, 0.12, 14), w, 0, 0.06, 0); for (const [x, z] of [[0, 0], [-0.16, 0.04], [0.16, 0.04], [0, 0.15], [0, -0.13]]) H2(new T.SphereGeometry(0.17, 10, 8), w, x, 0.27, z); break; }
      case 'hardhat': { const hm = MB(0xffc928); H2(new T.SphereGeometry(0.38, 14, 8, 0, TAU, 0, PI * 0.5), hm, 0, -0.02, 0); H2(new T.BoxGeometry(0.5, 0.03, 0.18), hm, 0, 0.0, 0.34); H2(new T.BoxGeometry(0.06, 0.12, 0.62), hm, 0, 0.16, 0); break; }
      case 'band': { const rm = MB(0xe8333f); const t = H2(new T.TorusGeometry(0.34, 0.06, 6, 20), rm, 0, -0.17, 0); t.rotation.x = PI / 2; t.scale.set(1, 0.84, 1); for (const k of [0, 1]) { const tl = H2(new T.BoxGeometry(0.08, 0.2, 0.02), rm, -0.34 - k * 0.06, -0.15 - k * 0.12, -0.1); tl.rotation.z = 0.5 + k * 0.4; } break; }
      case 'halo': { const r = H2(new T.TorusGeometry(0.2, 0.035, 8, 22), MB(0xffd966), 0, 0.2, 0); r.rotation.x = PI / 2.2; parts.spin = null; break; }
      case 'imp': { const hm = M(0xb3121f); for (const s of [-1, 1]) { const c = add(new T.ConeGeometry(0.08, 0.26, 6), hm, s * 0.28, 1.13, 0); c.rotation.z = -s * 0.45; } break; }
      case 'antennae': { for (const s of [-1, 1]) { const st = add(new T.CylinderGeometry(0.015, 0.015, 0.3, 5), dark, s * 0.2, 1.17, 0); st.rotation.z = -s * 0.35; add(new T.SphereGeometry(0.06, 8, 6), M(sp.ball || 0x6fe07a), s * 0.31, 1.32, 0); } break; }
      case 'cowboy': { const hm = M(0x9a5a2a); H2(new T.CylinderGeometry(0.5, 0.5, 0.04, 18), hm, 0, 0.0, 0); H2(new T.CylinderGeometry(0.24, 0.3, 0.26, 12), hm, 0, 0.14, 0); H2(new T.CylinderGeometry(0.26, 0.26, 0.04, 12), M(0xd9a05a), 0, 0.06, 0); break; }
      case 'wraps': { const wm = M(0xe8d8a8); for (const [y, r] of [[0.68, 0.4], [0.8, 0.41], [0.92, 0.36]]) { const t = add(new T.TorusGeometry(r, 0.03, 5, 18), wm, 0, y, 0); t.rotation.x = PI / 2; t.scale.set(1, 0.78, 1); } for (const y of [0.3, 0.4]) { const t = add(new T.TorusGeometry(0.26, 0.025, 5, 14), wm, 0, y, 0); t.rotation.x = PI / 2; } break; }
      case 'beanie': { const bm = M(sp.trim); H2(new T.SphereGeometry(0.37, 14, 8, 0, TAU, 0, PI * 0.5), bm, 0, -0.04, 0); const cf = H2(new T.TorusGeometry(0.35, 0.05, 6, 18), M(0xffffff), 0, -0.05, 0); cf.rotation.x = PI / 2; H2(new T.SphereGeometry(0.07, 8, 6), M(0xffffff), 0, 0.34, 0); break; }
      case 'pirate': { const bm = M(0x2a2a36); H2(new T.CylinderGeometry(0.5, 0.2, 0.2, 3), bm, 0, 0.08, 0).scale.set(1, 1, 0.62); H2(new T.SphereGeometry(0.05, 8, 6), MB(0xffffff), 0, 0.1, 0.3); const ep = add(new T.CircleGeometry(0.1, 10), MB(0x15151c), -0.17, 0.83, 0.262); break; }
      case 'ice': { const cm = MB(0xbff2ff); for (const [x, z, h, a] of [[0, 0, 0.4, 0], [-0.2, 0, 0.28, 0.45], [0.2, 0, 0.3, -0.45], [0, -0.16, 0.26, 0.3], [0, 0.16, 0.22, -0.3]]) { const c = H2(new T.ConeGeometry(0.08, h, 5), cm, x, h / 2 - 0.02, z); c.rotation.z = a; } break; }
      case 'sprout': { const gr = M(0x3fbf4f); H2(new T.CylinderGeometry(0.02, 0.025, 0.18, 6), gr, 0, 0.09, 0); const l1 = H2(new T.SphereGeometry(0.11, 8, 6), gr, -0.1, 0.2, 0), l2 = H2(new T.SphereGeometry(0.11, 8, 6), M(0x6fe07a), 0.1, 0.22, 0); l1.scale.set(1.3, 0.5, 0.8); l2.scale.set(1.3, 0.5, 0.8); break; }
      case 'ears': { for (const s of [-1, 1]) add(new T.SphereGeometry(0.15, 10, 8), trim, s * 0.28, 1.08, -0.02); break; }
      case 'crystal': { const cm = M(0xa9f0ff); for (const [x, h, r] of [[0, 0.34, 0.09], [-0.17, 0.22, 0.07], [0.17, 0.25, 0.07]]) { const c = H2(new T.ConeGeometry(r, h, 5), cm, x, h / 2, 0); c.rotation.z = -x * 1.2; } break; }
      case 'spikes': { const sm = M(sp.trim); for (const [x, z] of [[0, 0], [-0.2, 0], [0.2, 0], [0, -0.16], [0, 0.16]]) H2(new T.ConeGeometry(0.07, 0.24, 5), sm, x, 0.12, z); break; }
      case 'ring': { const r = H2(new T.TorusGeometry(0.2, 0.03, 6, 20), MB(0xffa0f0), 0, 0.2, 0); r.rotation.x = PI / 2; H2(new T.SphereGeometry(0.05, 8, 6), M(sp.trim), 0, 0.06, 0); parts.spin = r; break; }
      case 'bolt': { const sh = new T.Shape(); [[.08, .34], [-.1, .1], [-.01, .1], [-.08, -.08], [.1, .16], [.01, .16]].forEach((p, i) => i ? sh.lineTo(p[0], p[1]) : sh.moveTo(p[0], p[1])); sh.closePath(); const m = H2(new T.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: false }), MB(0xffe14a), 0, 0.12, -0.025); break; }
      case 'crown': { const gm = M(0xffcf3f); H2(new T.CylinderGeometry(0.2, 0.22, 0.1, 10), gm, 0, 0.05, 0); for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; H2(new T.ConeGeometry(0.05, 0.16, 5), gm, Math.cos(a) * 0.17, 0.17, Math.sin(a) * 0.17); } H2(new T.SphereGeometry(0.045, 6, 5), M(0xff5a8a), 0, 0.12, 0.2); break; }
      case 'propeller': { H2(new T.CylinderGeometry(0.03, 0.03, 0.12, 6), dark, 0, 0.06, 0); const rt = new T.Group(); rt.position.y = 0.14; hat.add(rt); for (const rz of [0, PI / 2]) { const b = new T.Mesh(G(new T.BoxGeometry(0.4, 0.015, 0.07)), M(sp.trim)); b.rotation.y = rz; rt.add(b); } parts.spin = rt; break; }
      case 'santa': { const red = M(0xe8333f), wh = M(0xffffff); const c = H2(new T.ConeGeometry(0.27, 0.42, 12), red, 0.02, 0.22, 0); c.rotation.z = -0.28; c.position.x = 0.02; H2(new T.CylinderGeometry(0.29, 0.29, 0.1, 14), wh, 0, 0.04, 0); H2(new T.SphereGeometry(0.07, 8, 6), wh, 0.13, 0.43, 0); break; }
      case 'horns': { const hm = M(0xfff2d0); for (const s of [-1, 1]) { const c = add(new T.ConeGeometry(0.08, 0.3, 6), hm, s * 0.3, 1.1, 0); c.rotation.z = -s * 0.5; } break; }
      case 'dome': { const d = H2(new T.SphereGeometry(0.46, 14, 10), MB(0xbfe8ff, { transparent: true, opacity: 0.28, depthWrite: false }), 0, -0.22, 0); break; }
    }
    switch (sp.extra) {
      case 'shield': { const sh = new T.Shape(); sh.moveTo(0, 0.2); sh.lineTo(0.15, 0.14); sh.lineTo(0.15, -0.04); sh.lineTo(0, -0.22); sh.lineTo(-0.15, -0.04); sh.lineTo(-0.15, 0.14); sh.closePath(); add(new T.ExtrudeGeometry(sh, { depth: 0.05, bevelEnabled: false }), M(0x4a8cff), -0.46, 0.4, 0.06).rotation.y = 0.5; const sw = add(new T.BoxGeometry(0.05, 0.4, 0.03), M(0xdfe6f2), 0.46, 0.46, 0.08); sw.rotation.z = -0.3; break; }
      case 'staff': { add(new T.CylinderGeometry(0.02, 0.02, 0.8, 5), M(0x9a6a3a), 0.46, 0.5, 0.06); add(new T.SphereGeometry(0.07, 10, 8), MB(0x6fd8ff), 0.46, 0.94, 0.06); break; }
      case 'spatula': { add(new T.CylinderGeometry(0.016, 0.016, 0.5, 5), dark, 0.46, 0.5, 0.06); add(new T.BoxGeometry(0.14, 0.14, 0.02), M(0xb9c3d6), 0.46, 0.8, 0.06); break; }
      case 'wings': { for (const s of [-1, 1]) { const w = add(new T.SphereGeometry(0.2, 10, 8), M(0xffffff), s * 0.34, 0.72, -0.3); w.scale.set(0.35, 1.1, 0.7); w.rotation.z = s * 0.5; } break; }
      case 'tail': { const t = add(new T.TorusGeometry(0.12, 0.025, 5, 10, PI * 1.3), M(0xb3121f), 0, 0.3, -0.3); t.rotation.y = PI / 2; add(new T.ConeGeometry(0.05, 0.1, 4), M(0xb3121f), 0, 0.2, -0.35); break; }
      case 'cape': { const c = add(new T.BoxGeometry(0.62, 0.62, 0.04), M(0xe8333f), 0, 0.6, -0.28); c.rotation.x = 0.18; break; }
      case 'ghost': { const g = add(new T.SphereGeometry(0.4, 14, 10, 0, TAU, PI * 0.35, PI * 0.65), body, 0, 0.1, 0); g.scale.set(1.05, 1.0, 0.85); break; }
    }
    return { group: grp, parts, dispose() { gs.forEach((x) => x.dispose()); ms.forEach((m) => m.dispose()); } };
  }
  S.makeRobot = buildRobot;
  S.setRobot = (id) => {
    const rb = BH.robots.get(id); if (rb.id === robotId) return; robotId = rb.id; const ri = S.rig.roverIn;
    if (curRobot) { ri.remove(curRobot.group); curRobot.dispose(); } curRobot = buildRobot(rb.spec); ri.add(curRobot.group); S.parts = curRobot.parts;
  };

  /* ---- sky per stage (tiny 2x96 canvas) ---- */
  let skyTex = null, skyWorld = -1;
  S.setWorld = (w) => { w = Math.max(0, Math.min(CFG.worlds.length - 1, w | 0)); if (w === skyWorld) return; skyWorld = w; const sk = CFG.worlds[w].sky; const c = document.createElement('canvas'); c.width = 2; c.height = 96; const x = c.getContext('2d'), gr = x.createLinearGradient(0, 0, 0, 96);
    gr.addColorStop(0, sk[0]); gr.addColorStop(.55, sk[1]); gr.addColorStop(1, sk[2]); x.fillStyle = gr; x.fillRect(0, 0, 2, 96); if (skyTex) skyTex.dispose(); skyTex = new T.CanvasTexture(c); skyTex.colorSpace = T.SRGBColorSpace; scene.background = skyTex; };

  /* ---- battery ---- */
  let battery, batIn, ringMesh = [], sparkOrb = [], batParts = [], batGlow, matLock, matLockD, matGold, matGoldD;
  function buildBattery() {
    battery = new T.Group(); batIn = new T.Group(); battery.add(batIn); S.battery = battery; S.batIn = batIn;
    matGold = L$(0xffc83d, { emissive: 0xffa500, emissiveIntensity: 0.55 }); matGoldD = L$(0xe09a10, { emissive: 0x9a5a00, emissiveIntensity: 0.4 }); matLock = L$(0x9aa7b5, { emissive: 0x2a3340, emissiveIntensity: 0.3 }); matLockD = L$(0x6f7c8c);
    const bolt = new T.MeshBasicMaterial({ color: 0xfffbe0 }), glow = new T.MeshBasicMaterial({ color: 0xffa21f, transparent: true, opacity: 0.22, blending: T.AdditiveBlending, depthWrite: false }), spark = new T.MeshBasicMaterial({ color: 0xfff3a0, transparent: true, opacity: 0.95, blending: T.AdditiveBlending, depthWrite: false });
    const add = (m, a, b) => { batIn.add(m); batParts.push({ m, a, b }); };
    add(new T.Mesh(new T.CylinderGeometry(0.24, 0.24, 0.5, 14), matGold), matGold, matLock);
    for (const y of [-0.19, 0.17]) { const b = new T.Mesh(new T.CylinderGeometry(0.248, 0.248, 0.07, 14), matGoldD); b.position.y = y; add(b, matGoldD, matLockD); }
    const cap = new T.Mesh(new T.CylinderGeometry(0.19, 0.22, 0.1, 14), matGoldD); cap.position.y = 0.3; add(cap, matGoldD, matLockD); const nub = new T.Mesh(new T.CylinderGeometry(0.08, 0.08, 0.08, 10), matGold); nub.position.y = 0.38; add(nub, matGold, matLock);
    const sh = new T.Shape(); [[.07, .2], [-.09, -.01], [-.01, -.01], [-.07, -.2], [.09, .02], [.01, .02]].forEach((p, i) => i ? sh.lineTo(p[0], p[1]) : sh.moveTo(p[0], p[1])); sh.closePath();
    const bm = new T.Mesh(new T.ExtrudeGeometry(sh, { depth: 0.02, bevelEnabled: false }), bolt); bm.position.set(0, 0, 0.235); batIn.add(bm); S.bolt = bm;
    const gT = new T.TorusGeometry(0.4, 0.016, 6, 24); for (let i = 0; i < 2; i++) { const r = new T.Mesh(gT, spark); r.rotation.x = PI / 2; r.position.y = i ? 0.12 : -0.12; batIn.add(r); ringMesh.push(r); }
    const gS = new T.OctahedronGeometry(0.05, 0); for (let i = 0; i < 4; i++) { const s = new T.Mesh(gS, spark); batIn.add(s); sparkOrb.push(s); }
    batGlow = new T.Mesh(new T.CircleGeometry(0.46, 18), glow); batGlow.rotation.x = -PI / 2; batGlow.position.y = 0.012; battery.add(batGlow); scene.add(battery); batIn.rotation.y = AZ;
  }
  S.setBatteryLocked = (b) => { S.batLocked = b; for (const p of batParts) p.m.material = b ? p.b : p.a; for (const r of ringMesh) r.visible = !b; for (const s of sparkOrb) s.visible = !b; batGlow.visible = !b; };

  /* ---- challenge objects, coins, hint marker (pooled) ---- */
  let cores = [], spikes = [], portals = [], coins = [], hintG, marks = [], pMats;
  function buildObjects() {
    const mCore = new T.MeshBasicMaterial({ color: 0x5cf1ff }), mCoreGlow = new T.MeshBasicMaterial({ color: 0x3fd0ff, transparent: true, opacity: 0.28, blending: T.AdditiveBlending, depthWrite: false });
    const gCore = new T.OctahedronGeometry(0.2, 0), gCG = new T.CircleGeometry(0.3, 14); gCG.rotateX(-PI / 2);
    for (let i = 0; i < 6; i++) { const gr = new T.Group(), m = new T.Mesh(gCore, mCore), gl = new T.Mesh(gCG, mCoreGlow); gl.position.y = 0.015; m.position.y = 0.5; gr.add(m, gl); gr.visible = false; scene.add(gr); cores.push({ g: gr, m, cell: -1, on: false }); }
    const mCoin = L$(0xffd23d, { emissive: 0xc88a00, emissiveIntensity: 0.55 }), gCoin = new T.CylinderGeometry(0.19, 0.19, 0.05, 14); gCoin.rotateX(PI / 2);
    for (let i = 0; i < 12; i++) { const gr = new T.Group(), m = new T.Mesh(gCoin, mCoin); m.position.y = 0.42; gr.add(m); gr.visible = false; scene.add(gr); coins.push({ g: gr, m, cell: -1, on: false }); }
    const sx = L$(0xff5a5f, { emissive: 0x7a1016, emissiveIntensity: 0.5 }), sy = L$(0x4f9dff, { emissive: 0x10305f, emissiveIntensity: 0.5 });
    const cone = new T.ConeGeometry(0.075, 0.36, 6), arr = []; for (const [x, z] of [[-.2, -.2], [.2, -.2], [-.2, .2], [.2, .2], [0, 0]]) { const c = cone.clone(); c.translate(x, 0.18, z); arr.push(c); } const gSp = T.mergeGeometries(arr), gPl = new T.BoxGeometry(0.62, 0.025, 0.62);
    const pX = new T.MeshBasicMaterial({ color: 0xd9363e }), pY = new T.MeshBasicMaterial({ color: 0x2f74d6 }); S.spkMats = { sx, sy, pX, pY };
    for (let i = 0; i < 16; i++) { const gr = new T.Group(), pl = new T.Mesh(gPl, pX), sp = new T.Mesh(gSp, sx); pl.position.y = 0.012; gr.add(pl, sp); gr.visible = false; scene.add(gr); spikes.push({ g: gr, plate: pl, sp, cell: -1, type: 0, cur: 0 }); }
    pMats = [null, 0xff6bd6, 0x4fe3ff, 0xb6ff5a, 0xffb02e].map((c) => c ? new T.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.85 }) : null);
    const gD = new T.CircleGeometry(0.32, 18), gR = new T.TorusGeometry(0.34, 0.035, 6, 20);
    for (let i = 0; i < 8; i++) { const gr = new T.Group(), d = new T.Mesh(gD, pMats[1]), r = new T.Mesh(gR, pMats[1]); d.rotation.x = r.rotation.x = -PI / 2; d.position.y = 0.012; r.position.y = 0.03; gr.add(d, r); gr.visible = false; scene.add(gr); portals.push({ g: gr, d, r, cell: -1 }); }
    // hint / tutorial marker: pulsing ring + bouncing arrow
    hintG = new T.Group(); const hr = new T.Mesh((() => { const x = new T.RingGeometry(0.32, 0.45, 24); x.rotateX(-PI / 2); return x; })(), new T.MeshBasicMaterial({ color: 0x7dff9a, transparent: true, opacity: 0.9, depthWrite: false })); hr.position.y = 0.05;
    const ha = new T.Mesh(new T.ConeGeometry(0.16, 0.3, 4), new T.MeshBasicMaterial({ color: 0xffe14a })); ha.rotation.x = PI; ha.position.y = 1.0; hintG.add(hr, ha); hintG.visible = false; scene.add(hintG); S.hint = { g: hintG, ring: hr, arrow: ha };
    const gM = new T.CylinderGeometry(0.14, 0.14, 0.03, 12); S.matMark = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 }); S.matMarkBad = new T.MeshBasicMaterial({ color: 0xff5a5f, transparent: true, opacity: 0.9 });
    for (let i = 0; i < 20; i++) { const m = new T.Mesh(gM, S.matMark); m.visible = false; scene.add(m); marks.push(m); }
    S.cores = cores; S.coins = coins; S.spikes = spikes; S.portals = portals; S.marks = marks;
  }
  const spikeTarget = (sp) => { const next = S.vStep + 1; return (sp.type === LG.K_SPX ? (next & 1) : !(next & 1)) ? 1 : 0; };
  S.setHintAt = (L, cell) => { if (cell < 0) { hintG.visible = false; return; } hintG.visible = true; hintG.position.set(S.cellX(L, cell), 0, S.cellZ(L, cell)); };

  /* ---- board sync: make visuals match state ---- */
  S.sync = (L, St, o) => {
    o = o || {};
    for (let i = 0; i < MAXN; i++) { const t = tiles[i]; if (i >= L.n) { t.g.visible = false; continue; } t.gx = i % L.w; t.gz = (i / L.w) | 0; t.g.position.set(S.cx(L, t.gx), 0, S.cz(L, t.gz)); S.setTile(L, i, St.hp[i]);
      if (o.pop && St.hp[i] > 0) { tAnim[i] = -((t.gx + t.gz) * 0.03); t.g.scale.setScalar(0.001); } else { tAnim[i] = 1; t.g.scale.setScalar(1); } }
    battery.position.set(S.cellX(L, L.goal), 0, S.cellZ(L, L.goal)); battery.visible = true; battery.scale.setScalar(1); S.setBatteryLocked(L.nCores > 0 && St.cores !== L.allMask);
    cores.forEach((c) => { c.on = false; c.g.visible = false; }); coins.forEach((c) => { c.on = false; c.g.visible = false; });
    for (let i = 0; i < L.n; i++) { const k = L.coreIdx[i]; if (k >= 0) { const c = cores[k]; c.cell = i; c.g.position.set(S.cellX(L, i), 0, S.cellZ(L, i)); c.on = !(St.cores & (1 << k)); c.g.visible = c.on; }
      const q = L.coinIdx[i]; if (q >= 0) { const c = coins[q]; c.cell = i; c.g.position.set(S.cellX(L, i), 0, S.cellZ(L, i)); c.on = !(St.coins & (1 << q)); c.g.visible = c.on; } }
    spikes.forEach((s) => { s.g.visible = false; }); L.spikes.forEach((cell, k) => { const s = spikes[k]; s.cell = cell; s.type = L.kind[cell]; s.plate.material = s.type === LG.K_SPX ? S.spkMats.pX : S.spkMats.pY; s.sp.material = s.type === LG.K_SPX ? S.spkMats.sx : S.spkMats.sy;
      s.g.position.set(S.cellX(L, cell), 0, S.cellZ(L, cell)); s.g.visible = St.hp[cell] > 0; s.cur = o.instantSpikes ? spikeTarget(s) : s.cur; s.sp.scale.y = Math.max(0.001, s.cur); s.sp.visible = s.cur > 0.03; });
    portals.forEach((p) => { p.g.visible = false; }); let pk = 0; for (let i = 0; i < L.n; i++) if (L.kind[i] === LG.K_PORTAL) { const p = portals[pk++]; p.cell = i; p.d.material = p.r.material = pMats[L.pdig[i]]; p.g.position.set(S.cellX(L, i), 0, S.cellZ(L, i)); p.g.visible = true; }
    const rv = S.rig.rover; rv.position.set(S.cellX(L, St.pos), 0, S.cellZ(L, St.pos)); rv.visible = true; rv.rotation.set(0, 0, 0); S.rig.roverIn.rotation.set(0, 0, 0); S.rig.roverIn.position.y = 0; S.rig.blob.visible = true; hintG.visible = false;
  };
  S.hideCellObjs = (cell) => { const sp = spikes.find((s) => s.cell === cell); if (sp) sp.g.visible = false; };
  S.collectCore = (k) => { const c = cores[k]; c.on = false; c.g.visible = false; S.burstSparks(c.g.position.x, 0.5, c.g.position.z, 8); };
  S.collectCoin = (k) => { const c = coins[k]; c.on = false; c.g.visible = false; S.burstSparks(c.g.position.x, 0.45, c.g.position.z, 6); };

  /* ---- clouds: ONE small canvas texture on flat camera-facing planes (2 triangles each). Soft rounded cartoon puffs. ---- */
  let clouds = [], cloudLim = 6;
  function cloudTexture() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d');
    const shape = (dy, col) => { x.fillStyle = col; x.beginPath(); x.arc(70, 84 + dy, 30, 0, TAU); x.arc(112, 62 + dy, 40, 0, TAU); x.arc(160, 68 + dy, 34, 0, TAU); x.arc(196, 88 + dy, 26, 0, TAU); x.roundRect(48, 80 + dy, 172, 34, 17); x.fill(); };
    shape(7, '#cfe6fa'); shape(0, '#ffffff'); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = T.LinearFilter; return t;
  }
  function buildClouds() {
    const gP = new T.PlaneGeometry(1, 0.5), mat = new T.MeshBasicMaterial({ map: cloudTexture(), transparent: true, depthWrite: false, opacity: 0.96 }); let sd = 11; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    const mk = (lane, f, k, sc, sp) => { const m = new T.Mesh(gP, mat); m.quaternion.copy(camera.quaternion); m.scale.set(sc, sc, 1); m.renderOrder = -1; scene.add(m); clouds.push({ m, lane, f, k, sp, sx: 0, sy: 0, d: 0 }); };
    for (let k = 0; k < 4; k++) mk('h', (k + r() * .6) / 4, r(), 2.2 + r() * 1.6, 0.16 + r() * 0.08);
    for (let k = 0; k < 4; k++) mk('l', (k + r() * .6) / 4, r(), 2.4 + r() * 1.8, 0.12 + r() * 0.08);
  }
  const placeCloud = (c) => { const D = 14; c.m.position.set(R[0] * c.sx + U[0] * c.sy - C[0] * D, R[1] * c.sx + U[1] * c.sy - C[1] * D, R[2] * c.sx + U[2] * c.sy - C[2] * D); };
  function layoutClouds(fr, bd) { // fr: frustum rect, bd: board screen rect. Clouds only live ABOVE and BELOW the board, with a clear gap.
    cloudLim = (fr.r - fr.l) / 2 + 3; const mid = (fr.l + fr.r) / 2, topGap = fr.t - bd.t, botGap = bd.b - fr.b;
    for (const c of clouds) {
      if (c.lane === 'h') { c.sy = bd.t + 1.2 + c.k * Math.max(0.1, topGap - 2.2); c.m.visible = topGap > 1.5; }
      else { c.sy = bd.b - 1.4 - c.k * Math.max(0.1, botGap - 2.2); c.m.visible = botGap > 1.8; }
      c.sx = mid + c.f * 2 * cloudLim - cloudLim + c.d; placeCloud(c);
    }
  }
  S.showIslands = () => {};

  /* ---- fx pools ---- */
  let crumbs = [], sparks = [], rings = [], crumbI = 0, ringI = 0;
  function buildFx() {
    const gC = new T.BoxGeometry(1, 1, 1), mA = L$(0xffb43a, { emissive: 0xff7a14, emissiveIntensity: 0.3 }), mE = L$(0xa06a3a);
    for (let i = 0; i < 40; i++) { const m = new T.Mesh(gC, i & 1 ? mA : mE); m.visible = false; scene.add(m); crumbs.push({ m, vx: 0, vy: 0, vz: 0, rx: 0, rz: 0, on: false }); }
    const gS = new T.OctahedronGeometry(0.09, 0), ms = new T.MeshBasicMaterial({ color: 0xfff3a0, transparent: true, opacity: 0.95, blending: T.AdditiveBlending, depthWrite: false });
    for (let i = 0; i < 18; i++) { const m = new T.Mesh(gS, ms); m.visible = false; scene.add(m); sparks.push({ m, vx: 0, vy: 0, vz: 0, t: 0, on: false }); }
    const gR = new T.RingGeometry(0.3, 0.37, 24); gR.rotateX(-PI / 2); for (let i = 0; i < 4; i++) { const m = new T.Mesh(gR, new T.MeshBasicMaterial({ color: 0xffb43a, transparent: true, opacity: 0.8, depthWrite: false, blending: T.AdditiveBlending })); m.visible = false; scene.add(m); rings.push({ m, t: 1 }); }
  }
  S.spawnCrumbs = (x, z) => { for (let k = 0; k < 9; k++) { const c = crumbs[crumbI++ % crumbs.length], big = k === 0, s = big ? 0.42 : 0.1 + Math.random() * 0.14; c.m.visible = true; c.on = true; c.m.scale.set(s, s * (big ? 0.5 : 1), s);
    c.m.position.set(x + (Math.random() - .5) * 0.6, big ? -0.1 : 0.05, z + (Math.random() - .5) * 0.6); c.vx = (Math.random() - .5) * 1.6; c.vz = (Math.random() - .5) * 1.6; c.vy = big ? 0.3 : 1 + Math.random() * 1.8; c.rx = (Math.random() - .5) * 8; c.rz = (Math.random() - .5) * 8; } };
  S.spawnRing = (x, z) => { const r = rings[ringI++ % rings.length]; r.t = 0; r.m.visible = true; r.m.position.set(x, 0.02, z); };
  S.burstSparks = (x, y, z, n) => { n = n || sparks.length; for (let k = 0; k < n; k++) { const s = sparks[k], a = k / n * TAU; s.on = true; s.t = 0; s.m.visible = true; s.m.position.set(x, y, z); const sp = 1.5 + Math.random() * 1.6; s.vx = Math.cos(a) * sp; s.vz = Math.sin(a) * sp; s.vy = 2.2 + Math.random() * 2; s.m.scale.setScalar(1); } };
  S.updateFx = (dt) => {
    let busy = false;
    for (const c of crumbs) if (c.on) { busy = true; c.vy -= 15 * dt; c.m.position.x += c.vx * dt; c.m.position.y += c.vy * dt; c.m.position.z += c.vz * dt; c.m.rotation.x += c.rx * dt; c.m.rotation.z += c.rz * dt; if (c.m.position.y < -9) { c.on = false; c.m.visible = false; } }
    for (const s of sparks) if (s.on) { busy = true; s.t += dt; s.vy -= 6 * dt; s.m.position.x += s.vx * dt; s.m.position.y += s.vy * dt; s.m.position.z += s.vz * dt; s.m.rotation.y += 6 * dt; const k = 1 - s.t / 0.9; if (k <= 0) { s.on = false; s.m.visible = false; } else s.m.scale.setScalar(k); }
    for (const r of rings) if (r.t < 1) { busy = true; r.t += dt / 0.5; if (r.t >= 1) { r.m.visible = false; continue; } r.m.scale.setScalar(0.7 + r.t * 1.2); r.m.material.opacity = 0.8 * (1 - r.t); }
    return busy;
  };

  /* ---- ambient animation (battery, cores, coins, portals, spikes, clouds, hint). returns true if something visibly changes fast ---- */
  S.ambient = (dt, time, paused) => {
    let act = false;
    for (let i = 0; i < MAXN; i++) if (tAnim[i] < 1) { act = true; if (paused) continue; tAnim[i] += dt * 3.2; const t = Math.max(0, tAnim[i]); if (t >= 1) { tAnim[i] = 1; tiles[i].g.scale.setScalar(1); } else if (tAnim[i] > 0) { const e = t - 1, s = 1 + 2.7 * e * e * e + 1.7 * e * e; tiles[i].g.scale.setScalar(Math.max(0.001, s)); } }
    for (const s of spikes) if (s.g.visible) { const tg = spikeTarget(s); if (Math.abs(s.cur - tg) > 0.01) { act = true; s.cur += (tg - s.cur) * Math.min(1, dt * 14); s.sp.scale.y = Math.max(0.001, s.cur); s.sp.visible = s.cur > 0.03; } }
    if (battery.scale.x > 0.99 && !S.batLocked) { batIn.position.y = 0.58 + Math.sin(time * 2.3) * 0.07; batIn.rotation.y = AZ + Math.sin(time * 1.1) * 0.25; ringMesh[0].rotation.z = time * 1.6; ringMesh[1].rotation.z = -time * 1.2;
      for (let i = 0; i < 4; i++) { const a = time * 1.8 + i * PI / 2, s = sparkOrb[i]; s.position.set(Math.cos(a) * 0.42, 0.1 + Math.sin(time * 2 + i * 1.7) * 0.28, Math.sin(a) * 0.42); s.scale.setScalar(0.6 + 0.5 * Math.abs(Math.sin(time * 3 + i))); } batGlow.scale.setScalar(1 + Math.sin(time * 3) * 0.08); }
    else if (S.batLocked) { batIn.position.y = 0.5; batIn.rotation.y = AZ; }
    for (const c of cores) if (c.on) { c.m.position.y = 0.5 + Math.sin(time * 2.6 + c.cell) * 0.07; c.m.rotation.y = time * 2; }
    for (const c of coins) if (c.on) { c.m.position.y = 0.42 + Math.sin(time * 3 + c.cell) * 0.06; c.m.rotation.y = time * 3; }
    for (const p of portals) if (p.g.visible) { p.r.rotation.z = time * 1.5; p.d.scale.setScalar(0.9 + Math.sin(time * 3 + p.cell) * 0.08); }
    if (hintG.visible) { act = true; hintG.userData.t = (hintG.userData.t || 0) + dt; const t = hintG.userData.t; S.hint.arrow.position.y = 0.95 + Math.abs(Math.sin(t * 4)) * 0.25; S.hint.ring.scale.setScalar(1 + Math.sin(t * 5) * 0.12); }
    if (S.parts) { if (S.parts.spin) S.parts.spin.rotation.y += dt * 9; }
    const mid = (camera.left + camera.right) / 2; for (const c of clouds) if (c.m.visible) { c.d += c.sp * dt; let u = c.f * 2 * cloudLim - cloudLim + c.d; u = ((u + cloudLim) % (2 * cloudLim) + 2 * cloudLim) % (2 * cloudLim) - cloudLim; c.sx = mid + u; placeCloud(c); }
    return act;
  };

  /* ---- camera fit by exact projection of the board bounds ---- */
  const v3 = () => new T.Vector3();
  S.fit = (L, insTop, insBot, insSide) => {
    if (!L || !W || !H) return; const hw = L.w / 2 + 0.45, hh = L.h / 2 + 0.45; let mnx = 1e9, mxx = -1e9, mny = 1e9, mxy = -1e9;
    for (const sx of [-hw, hw]) for (const sz of [-hh, hh]) for (const y of [-0.95, 1.35]) { const px = sx * R[0] + y * R[1] + sz * R[2], py = sx * U[0] + y * U[1] + sz * U[2]; if (px < mnx) mnx = px; if (px > mxx) mxx = px; if (py < mny) mny = py; if (py > mxy) mxy = py; }
    const availH = Math.max(60, H - insTop - insBot), ppu = Math.min((W - 2 * (insSide || 0)) / (mxx - mnx + 0.3), availH / (mxy - mny + 0.3), 104), cxs = (mnx + mxx) / 2, cys = (mny + mxy) / 2;
    const topW = cys + (insTop + availH / 2) / ppu; camera.left = cxs - W / ppu / 2; camera.right = cxs + W / ppu / 2; camera.top = topW; camera.bottom = topW - H / ppu; camera.updateProjectionMatrix();
    layoutClouds({ l: camera.left, r: camera.right, t: camera.top, b: camera.bottom }, { t: mxy, b: mny });
  };
  S.resize = (w, h, pr) => { W = w; H = h; renderer.setPixelRatio(pr); renderer.setSize(w, h, false); };
  S.render = () => renderer.render(scene, camera);
  S.info = () => renderer.info.render;
  const ray = new T.Raycaster(), ndc = new T.Vector2(), list = [];
  S.pick = (L, cxp, cyp) => { const r = canvas.getBoundingClientRect(); ndc.set((cxp - r.left) / r.width * 2 - 1, -((cyp - r.top) / r.height * 2 - 1)); ray.setFromCamera(ndc, camera); list.length = 0; for (let i = 0; i < L.n; i++) if (tiles[i].g.visible) list.push(tiles[i].top); const h = ray.intersectObjects(list, false)[0]; return h ? h.object.userData.idx : -1; };
  const tv = new T.Vector3();
  S.cellToScreen = (L, cell, y) => { camera.updateMatrixWorld(); tv.set(S.cellX(L, cell), y || 0.3, S.cellZ(L, cell)); tv.project(camera); return { x: (tv.x + 1) / 2 * W, y: (1 - tv.y) / 2 * H }; };
})(typeof window !== 'undefined' ? window : globalThis);
