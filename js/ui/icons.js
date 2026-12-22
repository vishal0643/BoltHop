/* Icon images from the Assets/ folder (exact file names). Missing file => icon simply stays hidden, the text label remains. */
(function (g) {
  const BH = g.BH = g.BH || {}, DIR = 'Assets/';
  const F = { coin: 'Coin', power: 'power', star: 'Star', starOff: 'Empty-Star', undo: 'Undo', restart: 'Restart', hint: 'Hint', soundOn: 'Sound ON', soundOff: 'Sound OFF', pause: 'Pause', home: 'Home', levels: 'Levels',
    store: 'STORE', settings: 'Settings', community: 'community', mine: 'Pencile', robots: 'Robot', play: 'Play', back: 'Back', tick: 'Tick', core: 'core', lock: 'Lock', crown: 'Crown', gift: 'Gift', cup: 'Cup', sad: 'sad-bolt' };
  const CLEAN = ['coin', 'power', 'cup']; // these 3 files have a black background: it is removed once at start
  const url = {}, cache = {};
  const src = (k) => url[k] || (g.__EMB && g.__EMB[F[k] + '.png']) || encodeURI(DIR + F[k] + '.png');
  const icons = BH.icons = {
    logo: () => url.logo || (g.__EMB && g.__EMB['Logo.png']) || DIR + 'Logo.png',
    F, src,
    html: (k, cls) => k === 'mini' ? `<svg class="ico ${cls || ''}" viewBox="0 0 64 64" aria-hidden="true"><path d="M14 22h36c6 0 10 6 9 14l-2 10c-1 5-7 6-10 2l-5-6H22l-5 6c-3 4-9 3-10-2l-2-10c-1-8 3-14 9-14z" fill="#8f5bff" stroke="#241046" stroke-width="4" stroke-linejoin="round"/><rect x="17" y="29" width="4" height="12" rx="1.5" fill="#fff"/><rect x="13" y="33" width="12" height="4" rx="1.5" fill="#fff"/><circle cx="43" cy="31" r="3.2" fill="#ffd43b"/><circle cx="50" cy="37" r="3.2" fill="#ff4fa3"/></svg>` : k === 'bolt' ? '' : `<img class="ico ${cls || ''}" data-ic="${k}" src="${src(k)}" alt="" draggable="false" onerror="this.style.visibility='hidden'">`,
    img: (k) => { if (!cache[k]) { const i = new Image(); i.src = src(k); cache[k] = i; } return cache[k]; },
    // Loads every icon once, shrinks it to <=128px (saves RAM on 2 GB phones) and clears the black backdrop of coin/power/cup.
    // If the browser blocks canvas reads (plain file:// double-click) the original file is simply used as it is.
    prep() {
      const one = (k, R0) => new Promise((ok) => { const im = new Image(); im.onload = () => { try {
        const R = R0, sc = Math.min(1, R / Math.max(im.naturalWidth, im.naturalHeight)), w = Math.max(1, Math.round(im.naturalWidth * sc)), h = Math.max(1, Math.round(im.naturalHeight * sc));
        const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, w, h);
        if (CLEAN.indexOf(k) >= 0) {
          const d = x.getImageData(0, 0, w, h), p = d.data, seen = new Uint8Array(w * h), st = [];
          const dark = (i) => p[i * 4 + 3] > 0 && p[i * 4] < 40 && p[i * 4 + 1] < 40 && p[i * 4 + 2] < 40;
          for (let i = 0; i < w; i++) st.push(i, (h - 1) * w + i); for (let j = 0; j < h; j++) st.push(j * w, j * w + w - 1);
          while (st.length) { const i = st.pop(); if (seen[i]) continue; seen[i] = 1; if (!dark(i)) continue; p[i * 4 + 3] = 0; const xx = i % w, yy = (i / w) | 0; if (xx > 0) st.push(i - 1); if (xx < w - 1) st.push(i + 1); if (yy > 0) st.push(i - w); if (yy < h - 1) st.push(i + w); }
          x.putImageData(d, 0, 0);
        }
        url[k] = c.toDataURL('image/png');
      } catch (e) { /* keep original */ } ok(); }; im.onerror = () => ok(); im.src = k === 'logo' ? ((g.__EMB && g.__EMB['Logo.png']) || DIR + 'Logo.png') : src(k); });
      const keys = Object.keys(F).concat('logo'); const jobs = [keys.reduce((p, k) => p.then(() => one(k, k === 'logo' ? 560 : 96)), Promise.resolve())];
      return Promise.race([Promise.all(jobs), new Promise((r) => setTimeout(r, 3500))]);
    },
  };
})(window);
