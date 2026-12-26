/* Pure puzzle logic + text-level parser. No rendering. dirs: 0=UP(-z) 1=RIGHT(+x) 2=DOWN(+z) 3=LEFT(-x)
   LEVEL TEXT:  # Name | limit=8 | par=6 | hint=text | boss=1     (optional header)
                s b b a        one row per line, one letter per tile (spaces optional)
                b c b b        b normal  a cracked  d stone (survives one extra hop)  u spring (bounces you one tile further)  c pit  s start  g battery  e energy core
                b b o g        o coin tile  x/y spikes (deadly on odd/even moves)  1-4 portal pairs
   Blank line = next level. */
(function (g) {
  const BH = g.BH = g.BH || {};
  const DX = [0, 1, 0, -1], DZ = [-1, 0, 1, 0], MAXW = 7, MAXN = 49;
  const K_NORMAL = 0, K_CORE = 1, K_SPX = 2, K_SPY = 3, K_PORTAL = 4, K_SPRING = 5;
  const TOK = { b: 1, a: 1, d: 1, u: 1, c: 1, s: 1, g: 1, e: 1, o: 1, x: 1, y: 1, '1': 1, '2': 1, '3': 1, '4': 1, '.': 1, _: 1 };

  function parsePack(text) {
    const levels = [], errors = [], blocks = String(text).replace(/\r/g, '').split(/\n\s*\n/); let n = 0;
    for (const blk of blocks) {
      const lines = blk.split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('//')); if (!lines.length) continue; n++;
      const def = { name: 'Level ' + n, limit: 0, par: 0, hint: '', boss: 0, rows: [] };
      for (const ln of lines) {
        if (ln[0] === '#') {
          const parts = ln.slice(1).split('|').map((s) => s.trim()); if (parts[0]) def.name = parts[0];
          for (let i = 1; i < parts.length; i++) { const k = parts[i].indexOf('='); if (k < 0) continue; const key = parts[i].slice(0, k).trim().toLowerCase(), val = parts[i].slice(k + 1).trim();
            if (key === 'limit' || key === 'par' || key === 'boss') def[key] = parseInt(val, 10) || 0; else if (key === 'hint') def.hint = val; }
        } else def.rows.push((/\s/.test(ln) ? ln.split(/\s+/) : ln.split('')).map((t) => t.toLowerCase()));
      }
      const r = buildLevel(def); if (r.error) errors.push('Level ' + n + ' (' + def.name + '): ' + r.error); else levels.push(r.L);
    }
    return { levels, errors };
  }
  function buildLevel(def) {
    const rows = def.rows, h = rows.length; let w = 0; for (const r of rows) w = Math.max(w, r.length);
    if (!h || !w) return { error: 'empty map' }; if (w > MAXW || h > MAXW) return { error: 'map too big (max ' + MAXW + 'x' + MAXW + ')' };
    const n = w * h, hp = new Uint8Array(n), kind = new Uint8Array(n), portal = new Int16Array(n).fill(-1), coreIdx = new Int8Array(n).fill(-1), coinIdx = new Int8Array(n).fill(-1), pdig = new Uint8Array(n);
    let start = -1, goal = -1, nCores = 0, nCoins = 0, ns = 0, ng = 0; const pp = {};
    for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) {
      const t = rows[z][x] === undefined ? 'c' : rows[z][x], i = z * w + x; if (!TOK[t]) return { error: 'unknown block "' + t + '" at row ' + (z + 1) + ', col ' + (x + 1) };
      switch (t) {
        case 'c': case '.': case '_': hp[i] = 0; break; case 'a': hp[i] = 1; break;
        case 's': hp[i] = 2; start = i; ns++; break; case 'g': hp[i] = 2; goal = i; ng++; break;
        case 'e': hp[i] = 2; kind[i] = K_CORE; coreIdx[i] = nCores++; break; case 'o': hp[i] = 2; if (nCoins < 12) coinIdx[i] = nCoins++; break;
        case 'd': hp[i] = 3; break; case 'u': hp[i] = 2; kind[i] = K_SPRING; break;
        case 'x': hp[i] = 2; kind[i] = K_SPX; break; case 'y': hp[i] = 2; kind[i] = K_SPY; break; case 'b': hp[i] = 2; break;
        default: hp[i] = 255; kind[i] = K_PORTAL; pdig[i] = +t; (pp[t] = pp[t] || []).push(i);
      }
    }
    if (ns !== 1) return { error: 'needs exactly one start (s), found ' + ns }; if (ng !== 1) return { error: 'needs exactly one goal (g), found ' + ng };
    if (nCores > 6) return { error: 'max 6 energy cores' };
    for (const k in pp) { if (pp[k].length !== 2) return { error: 'portal ' + k + ' must appear exactly twice' }; portal[pp[k][0]] = pp[k][1]; portal[pp[k][1]] = pp[k][0]; }
    const spikes = []; for (let i = 0; i < n; i++) if (kind[i] === K_SPX || kind[i] === K_SPY) spikes.push(i); if (spikes.length > 16) return { error: 'max 16 spike tiles' };
    return { L: { w, h, n, hp, kind, portal, coreIdx, coinIdx, pdig, nCores, nCoins, allMask: (1 << nCores) - 1, start, goal, spikes, name: def.name, hint: def.hint, limit: def.limit, par: def.par, boss: def.boss,
      mech: { cores: nCores > 0, spikes: spikes.length > 0, portals: Object.keys(pp).length > 0 } } };
  }
  const makeState = (L) => ({ pos: L.start, hp: L.hp.slice(), cores: 0, coins: 0, step: 0 });
  const resetState = (L, S) => { S.pos = L.start; S.hp.set(L.hp); S.cores = 0; S.coins = 0; S.step = 0; };
  const copyState = (d, s) => { d.pos = s.pos; d.hp.set(s.hp); d.cores = s.cores; d.coins = s.coins || 0; d.step = s.step; };
  // kinds: 0 moved, 1 fell (void/outside), 2 won, 3 spiked. Only the vacated tile degrades.
  function move(L, S, dir, out) {
    const from = S.pos, x = from % L.w, z = (from / L.w) | 0, nx = x + DX[dir], nz = z + DZ[dir];
    if (L.kind[from] !== K_PORTAL && S.hp[from] > 0) S.hp[from]--;
    out.from = from; out.fromHp = S.hp[from]; out.nx = nx; out.nz = nz; out.to = -1; out.kind = 1; out.tele = -1; out.bounce = false; out.core = -1; out.coin = -1; out.unlocked = false;
    if (nx < 0 || nz < 0 || nx >= L.w || nz >= L.h) return out;
    const to = nz * L.w + nx; out.to = to; if (S.hp[to] === 0) return out;
    S.step++; const k = L.kind[to];
    if ((k === K_SPX && (S.step & 1)) || (k === K_SPY && !(S.step & 1))) { S.pos = to; out.kind = 3; return out; }
    let dest = to; /* spring: launches the hopper one more tile in the same direction (only onto a solid plain/core tile) */
    if (k === K_SPRING) { const bx = nx + DX[dir], bz = nz + DZ[dir]; if (bx >= 0 && bz >= 0 && bx < L.w && bz < L.h) { const b = bz * L.w + bx, kb = L.kind[b]; if (S.hp[b] > 0 && (kb === K_NORMAL || kb === K_CORE)) { dest = b; if (S.hp[to] > 0) S.hp[to]--; out.tele = b; out.bounce = true; } } }
    S.pos = dest; out.kind = 0;
    const ci = L.coinIdx[dest]; if (ci >= 0 && !(S.coins & (1 << ci))) { S.coins |= 1 << ci; out.coin = ci; }
    if (k === K_PORTAL) { out.tele = L.portal[to]; S.pos = out.tele; return out; }
    if (L.kind[dest] === K_CORE) { const c = L.coreIdx[dest], bit = 1 << c; if (!(S.cores & bit)) { S.cores |= bit; out.core = c; out.unlocked = S.cores === L.allMask; } }
    if (dest === L.goal && S.cores === L.allMask) out.kind = 2;
    return out;
  }
  const mkKey = (S) => { let s = String.fromCharCode(S.pos, S.cores, S.step & 1); for (let i = 0; i < S.hp.length; i++) s += String.fromCharCode(S.hp[i]); return s; };
  // BFS from an arbitrary state. returns {path, capped}
  function solveFrom(L, S0, maxDepth, cap) {
    cap = cap || 400000; const out = {}, start = { pos: S0.pos, hp: S0.hp.slice(), cores: S0.cores, coins: 0, step: S0.step }, seen = new Set([mkKey(start)]); let frontier = [{ s: start, path: [] }], count = 0;
    for (let d = 0; d < maxDepth; d++) { const next = [];
      for (const f of frontier) for (let dir = 0; dir < 4; dir++) {
        const s = { pos: f.s.pos, hp: f.s.hp.slice(), cores: f.s.cores, coins: 0, step: f.s.step }; move(L, s, dir, out);
        if (out.kind === 2) return { path: f.path.concat(dir) }; if (out.kind === 1 || out.kind === 3) continue;
        const k = mkKey(s); if (seen.has(k)) continue; seen.add(k); if (++count > cap) return { path: null, capped: true }; next.push({ s, path: f.path.concat(dir) }); }
      frontier = next; }
    return { path: null };
  }
  // Same search as solveFrom, but lean (parent links, no path copies) and cut into short time slices so a phone never freezes.
  function solveAsync(L, S0, maxDepth, cap, done) {
    const n = S0.hp.length, hps = [S0.hp.slice()], pos = [S0.pos], cor = [S0.cores], stp = [S0.step], par = [-1], dir = [0], dep = [0], seen = new Set([mkKey({ pos: S0.pos, hp: S0.hp, cores: S0.cores, step: S0.step })]), out = {}, tmp = { pos: 0, hp: new Uint8Array(n), cores: 0, coins: 0, step: 0 };
    let head = 0, cancelled = false;
    const path = (i) => { const r = []; while (par[i] >= 0) { r.push(dir[i]); i = par[i]; } return r.reverse(); };
    function slice() {
      if (cancelled) return; const t0 = Date.now();
      while (head < hps.length) {
        const i = head++; if (dep[i] >= maxDepth) continue;
        for (let d = 0; d < 4; d++) {
          tmp.pos = pos[i]; tmp.cores = cor[i]; tmp.coins = 0; tmp.step = stp[i]; tmp.hp.set(hps[i]); move(L, tmp, d, out);
          if (out.kind === 2) return done({ path: path(i).concat(d) }); if (out.kind === 1 || out.kind === 3) continue;
          const k = mkKey(tmp); if (seen.has(k)) continue; seen.add(k); if (hps.length > cap) return done({ path: null, capped: true });
          hps.push(tmp.hp.slice()); pos.push(tmp.pos); cor.push(tmp.cores); stp.push(tmp.step); par.push(i); dir.push(d); dep.push(dep[i] + 1);
        }
        if (Date.now() - t0 > 7) return setTimeout(slice, 8);
      }
      done({ path: null });
    }
    setTimeout(slice, 0); return () => { cancelled = true; };
  }
  const solve = (L, maxDepth, cap) => solveFrom(L, makeState(L), maxDepth, cap);
  function plainDist(L) {
    const q = [L.start], d = new Int16Array(L.n).fill(-1); d[L.start] = 0;
    for (let h = 0; h < q.length; h++) { const p = q[h], x = p % L.w, z = (p / L.w) | 0;
      for (let k = 0; k < 4; k++) { const nx = x + DX[k], nz = z + DZ[k]; if (nx < 0 || nz < 0 || nx >= L.w || nz >= L.h) continue; const t = nz * L.w + nx; if (L.hp[t] === 0 || d[t] >= 0) continue; d[t] = d[p] + 1; if (t === L.goal) return d[t]; q.push(t); } }
    return -1;
  }
  BH.logic = { DX, DZ, MAXW, MAXN, K_NORMAL, K_CORE, K_SPX, K_SPY, K_PORTAL, K_SPRING, parsePack, buildLevel, makeState, resetState, copyState, move, solve, solveFrom, solveAsync, plainDist };
  if (typeof module !== 'undefined') module.exports = BH.logic;
})(typeof window !== 'undefined' ? window : globalThis);
