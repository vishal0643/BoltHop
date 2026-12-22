/* Save data + economy (coins, power, owned items). Everything is stored in localStorage and survives corrupted data. */
(function (g) {
  const BH = g.BH = g.BH || {}, KEY = 'bolthop.save.v1';
  const def = () => ({ unlocked: 0, stars: [], coins: 0, power: 0, owned: { robots: ['bolt'], themes: ['meadow'] }, equip: { robot: 'bolt', theme: 'meadow' },
    s: { sound: true, music: true, low: false, lowSet: false, reduce: false, mode: 'direct', kid: false, res: 'auto' }, seen: { tutorial: false, age: false, worlds: [] }, custom: '', bl: null, boss: [], adp: {}, plays: 0, dda: { w: 0, l: 0, bonus: 0, next: 7, ret: 0 } });
  let d = def();
  try {
    const o = JSON.parse(localStorage.getItem(KEY));
    if (o && typeof o === 'object') {
      const n = (v, a, b) => Math.max(a, Math.min(b, v | 0));
      d.unlocked = n(o.unlocked, 0, 999); d.coins = n(o.coins, 0, 9999999); d.power = n(o.power, 0, 9999999);
      d.stars = Array.isArray(o.stars) ? o.stars.slice(0, 1500).map((x) => n(x, 0, 3)) : [];
      if (o.owned) { for (const k of ['robots', 'themes']) if (Array.isArray(o.owned[k])) d.owned[k] = Array.from(new Set(d.owned[k].concat(o.owned[k].filter((x) => typeof x === 'string')))); }
      if (o.equip) { if (typeof o.equip.robot === 'string') d.equip.robot = o.equip.robot; if (typeof o.equip.theme === 'string') d.equip.theme = o.equip.theme; }
      if (o.s) { d.s.sound = o.s.sound !== false; d.s.music = o.s.music !== false; d.s.low = !!o.s.low; d.s.lowSet = !!o.s.lowSet; d.s.reduce = !!o.s.reduce; d.s.mode = o.s.mode === 'plan' ? 'plan' : 'direct'; d.s.kid = !!o.s.kid; d.s.res = ['auto', 'low', 'med', 'high'].indexOf(o.s.res) >= 0 ? o.s.res : 'auto'; }
      if (o.seen) { d.seen.tutorial = !!o.seen.tutorial; d.seen.age = !!o.seen.age; d.seen.worlds = Array.isArray(o.seen.worlds) ? o.seen.worlds.map((x) => x | 0) : []; }
      if (o.adp && typeof o.adp === 'object') for (const k in o.adp) if (typeof k === 'string') d.adp[k] = n(o.adp[k], 0, 99); d.plays = n(o.plays, 0, 999999);
      if (o.dda && typeof o.dda === 'object') d.dda = { w: n(o.dda.w, 0, 99), l: n(o.dda.l, 0, 99), bonus: n(o.dda.bonus, 0, 99999), next: n(o.dda.next, 7, 8), ret: n(o.dda.ret, 0, 9999) };
      d.custom = typeof o.custom === 'string' ? o.custom.slice(0, 20000) : ''; d.bl = o.bl && typeof o.bl === 'object' ? o.bl : null; d.boss = Array.isArray(o.boss) ? o.boss.slice(0, 20).map((x) => (x ? 1 : 0)) : [];
    } else { // carry progress over from the earlier "Echo Path" build if present
      const old = JSON.parse(localStorage.getItem('echopath.save.v2')); if (old) { d.unlocked = Math.max(0, old.unlocked | 0); d.stars = (old.stars || []).map((x) => x | 0); }
    }
  } catch (e) {}
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) {} };
  BH.save = {
    d, persist,
    addCoins(n) { d.coins += n | 0; persist(); }, addPower(n) { d.power += n | 0; persist(); },
    has(kind, id) { return d.owned[kind].indexOf(id) >= 0; },
    own(kind, id) { if (!BH.save.has(kind, id)) { d.owned[kind].push(id); persist(); } },
    canAfford(p) { return p ? (p.coins ? d.coins >= p.coins : d.power >= p.power) : true; },
    spend(p) { if (!BH.save.canAfford(p)) return false; if (p.coins) d.coins -= p.coins; else if (p.power) d.power -= p.power; persist(); return true; },
    stars(i) { return d.stars[i] | 0; }, totalStars() { let t = 0; for (const s of d.stars) t += s | 0; return t; },
    reset() { const keep = d.s; d = def(); d.s = keep; BH.save.d = d; persist(); },
  };
})(typeof window !== 'undefined' ? window : globalThis);
