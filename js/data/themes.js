/* Block looks. Textures are DRAWN IN CODE (64px canvases) only when a theme is equipped or previewed. */
(function (g) {
  const BH = g.BH = g.BH || {};
  const T = (id, name, a, b, side, tex, o) => Object.assign({ id, name, a, b, side, tex }, o);
  const list = [
    T('meadow', 'Meadow', '#a7e66f', '#6fd36a', '#b5804c', 'grass', { free: true }),
    T('crystal', 'Crystal', '#bfe9ff', '#9fb4ff', '#6a6fb8', 'crystal', { stage: 2, price: { coins: 160 } }),
    T('lava', 'Lava Rock', '#6b4a4a', '#59403f', '#3b2424', 'lava', { stage: 3, price: { coins: 200 } }),
    T('neon', 'Neon Grid', '#26305e', '#1c2450', '#141a3d', 'neon', { stage: 4, price: { coins: 240 } }),
    T('storm', 'Storm Cloud', '#aab8d4', '#8fa0c4', '#66779c', 'storm', { stage: 5, price: { coins: 280 } }),
    T('gold', 'Golden', '#ffd860', '#f2b83a', '#a8741c', 'gold', { stage: 6, price: { coins: 320 } }),
    T('candy', 'Candy', '#ff9ac8', '#ffe3f1', '#c9628e', 'candy', { price: { coins: 220 } }),
    T('sand', 'Beach', '#f6dd9c', '#efca7c', '#c08b4a', 'sand', { price: { coins: 150 } }),
    T('ocean', 'Ocean', '#58c8ff', '#3aa4f0', '#2a6fb0', 'ocean', { price: { power: 6 } }),
    T('snowy', 'Snow Candy', '#f4fbff', '#ffd0d6', '#8fb7d8', 'snow', { price: { power: 6 }, season: 'xmas' }),
  ];
  const byId = {}; list.forEach((t) => (byId[t.id] = t));
  const rnd = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
  // draw the top-face texture. v = 0|1 (checker variant). size = canvas px.
  function draw(ctx, th, v, S) {
    const col = v ? th.b : th.a, r = rnd(11 + v * 7 + th.id.length * 13), u = S / 64; ctx.fillStyle = col; ctx.fillRect(0, 0, S, S);
    const line = (c, w, pts) => { ctx.strokeStyle = c; ctx.lineWidth = w * u; ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0] * u, p[1] * u) : ctx.moveTo(p[0] * u, p[1] * u))); ctx.stroke(); };
    const dot = (x, y, rad, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x * u, y * u, rad * u, 0, 6.283); ctx.fill(); };
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    switch (th.tex) {
      case 'grass': for (let i = 0; i < 38; i++) { const x = r() * 64, y = r() * 64, h = 4 + r() * 6; line(r() < .5 ? 'rgba(255,255,255,.28)' : 'rgba(0,70,0,.22)', 1.6, [[x, y], [x + (r() - .5) * 3, y - h]]); } if (v) { dot(14, 46, 2.4, '#fff'); dot(48, 18, 2.4, '#ffe45c'); } break;
      case 'crystal': for (let i = 0; i < 7; i++) { const x = r() * 64, y = r() * 64; ctx.fillStyle = r() < .5 ? 'rgba(255,255,255,.35)' : 'rgba(80,80,200,.18)'; ctx.beginPath(); ctx.moveTo(x * u, y * u); ctx.lineTo((x + 14 + r() * 10) * u, (y + 4) * u); ctx.lineTo((x + 6) * u, (y + 16 + r() * 8) * u); ctx.fill(); } dot(50, 12, 2, '#fff'); dot(14, 50, 1.6, '#fff'); break;
      case 'lava': for (let i = 0; i < 4; i++) { let x = r() * 64, y = r() * 64; const pts = [[x, y]]; for (let k = 0; k < 4; k++) { x += (r() - .5) * 24; y += (r() - .5) * 24; pts.push([x, y]); } line('rgba(255,120,30,.9)', 3, pts); line('rgba(255,225,120,.9)', 1, pts); } break;
      case 'neon': line('rgba(60,220,255,.9)', 1.6, [[0, 32], [64, 32]]); line('rgba(255,70,210,.9)', 1.6, [[32, 0], [32, 64]]); ctx.strokeStyle = 'rgba(120,150,255,.5)'; ctx.lineWidth = 3 * u; ctx.strokeRect(2 * u, 2 * u, 60 * u, 60 * u); dot(32, 32, 4, v ? '#ffe45c' : '#5cf1ff'); break;
      case 'storm': for (let i = 0; i < 7; i++) dot(r() * 64, r() * 64, 7 + r() * 8, 'rgba(255,255,255,.22)'); for (let i = 0; i < 3; i++) dot(r() * 64, r() * 64, 5 + r() * 5, 'rgba(60,80,120,.18)'); break;
      case 'gold': ctx.strokeStyle = 'rgba(120,70,0,.5)'; ctx.lineWidth = 2 * u; ctx.strokeRect(5 * u, 5 * u, 54 * u, 54 * u); for (const [x, y] of [[9, 9], [55, 9], [9, 55], [55, 55]]) dot(x, y, 3, '#fff1b0'); line('rgba(255,255,255,.55)', 3, [[14, 50], [50, 14]]); break;
      case 'candy': ctx.fillStyle = 'rgba(255,255,255,.7)'; for (let i = -2; i < 6; i++) { ctx.beginPath(); ctx.moveTo((i * 16) * u, 64 * u); ctx.lineTo((i * 16 + 8) * u, 64 * u); ctx.lineTo((i * 16 + 72) * u, 0); ctx.lineTo((i * 16 + 64) * u, 0); ctx.fill(); } dot(32, 32, 5, '#ff4f9a'); break;
      case 'sand': for (let i = 0; i < 4; i++) line('rgba(160,110,40,.28)', 1.6, [[0, 12 + i * 16], [16, 8 + i * 16], [32, 14 + i * 16], [48, 8 + i * 16], [64, 12 + i * 16]]); for (let i = 0; i < 16; i++) dot(r() * 64, r() * 64, 0.8, 'rgba(120,80,20,.4)'); break;
      case 'ocean': for (let i = 0; i < 4; i++) line('rgba(255,255,255,.5)', 2, [[0, 10 + i * 16], [10, 4 + i * 16], [22, 12 + i * 16], [34, 4 + i * 16], [46, 12 + i * 16], [64, 6 + i * 16]]); break;
      case 'snow': for (let i = 0; i < 14; i++) dot(r() * 64, r() * 64, 1 + r() * 1.5, 'rgba(120,170,230,.5)'); if (v) { ctx.strokeStyle = '#ff5a6a'; ctx.lineWidth = 6 * u; ctx.beginPath(); ctx.moveTo(0, 64 * u); ctx.lineTo(64 * u, 0); ctx.stroke(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5 * u; ctx.stroke(); } else { dot(32, 32, 6, '#fff'); } break;
    }
    ctx.strokeStyle = 'rgba(0,0,0,.14)'; ctx.lineWidth = 2 * u; ctx.strokeRect(0, 0, S, S);
  }
  BH.themes = { list, byId, get: (id) => byId[id] || byId.meadow, draw };
})(typeof window !== 'undefined' ? window : globalThis);
