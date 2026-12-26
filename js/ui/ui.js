/* All DOM UI: HUD, menu, levels, store, settings, win/lose, intro, community + custom levels. */
(function (g) {
  const BH = g.BH = g.BH || {}, G = BH.game, S = BH.scene, LG = BH.logic, CFG = BH.CONFIG, SV = BH.save, A = () => BH.audio.sfx;
  const I = (k, c) => BH.icons.html(k, c), $ = (id) => document.getElementById(id), root = () => $('ui');
  const hex = (n) => '#' + ('000000' + n.toString(16)).slice(-6);
  const UI = BH.ui = { screens: {}, stack: [], hudOn: false, back: 'levels' };
  BH.seasonOn = (id) => { const s = CFG.season; if (!id) return true; if (id !== s.id) return false; const d = new Date(), m = d.getMonth(), day = d.getDate();
    return m > s.from[0] || (m === s.from[0] && day >= s.from[1]) || m < s.to[0] || (m === s.to[0] && day <= s.to[1]); };

  /* ---------- small helpers ---------- */
  const arrow = (deg) => '<svg viewBox="0 0 24 24" style="transform:rotate(' + deg + 'deg)"><path d="M12 2.5l9.5 10.5h-5.8v8.5H8.3V13H2.5z" fill="currentColor" stroke="#241046" stroke-width="1.6" stroke-linejoin="round"/></svg>';
  let lastToast = ['', 0];
  function toast(msg, kind) { const n = Date.now(); if (lastToast[0] === msg && n - lastToast[1] < 1800) return; lastToast = [msg, n]; const t = document.createElement('div'); t.className = 'toast ' + (kind || ''); t.textContent = msg; $('toasts').appendChild(t); setTimeout(() => t.remove(), 2100); }
  const TOASTS = { tapNear: ['Tap the tile next to Bolt', ''], needPower: ['Not enough power', 'bad'], noHint: ['Undo a step first', 'bad'], fell: ['Oops, fell!', 'bad'], spiked: ['Ouch, spikes!', 'bad'], needCoins: ['Not enough coins', 'bad'], thinking: ['Thinking...', ''] };
  UI.toast = (m, k) => toast(m, k);
  G.cb.toast = (k) => { const t = TOASTS[k]; if (t) toast(t[0], t[1]); else toast(k); };
  function countUp(el, to, ms, delay) { if (!to) { el.textContent = '0'; return; } setTimeout(() => { const t0 = performance.now(); (function f(t) { const k = Math.min(1, (t - t0) / ms); el.textContent = Math.round(to * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(f); })(t0); }, delay || 0); }

  /* ---------- 2D robot preview (store / cards / intro) - drawn on demand ---------- */
  const PIM = {};
  function drawRobot(cv, sp, locked) {
    const rb = BH.robots.list.find((r) => r.spec === sp); if (!rb || !rb.img) return drawRobot2D(cv, sp, locked);
    const draw = (im) => { const c = cv.getContext('2d'), n = cv.width; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, n, n); c.save(); c.beginPath(); c.roundRect(2, 2, n - 4, n - 4, n * 0.22); c.clip(); c.drawImage(im, 0, 0, n, n); if (locked) { c.fillStyle = 'rgba(30,10,70,.62)'; c.fillRect(0, 0, n, n); } c.restore(); c.lineWidth = Math.max(2, n * 0.035); c.strokeStyle = '#241046'; c.beginPath(); c.roundRect(2, 2, n - 4, n - 4, n * 0.22); c.stroke();
      if (locked) { const u = n / 100; c.fillStyle = '#ffd43b'; c.beginPath(); c.roundRect(34 * u, 46 * u, 32 * u, 26 * u, 6 * u); c.fill(); c.stroke(); c.lineWidth = 5 * u; c.beginPath(); c.arc(50 * u, 46 * u, 10 * u, Math.PI, 0); c.stroke(); c.fillStyle = '#241046'; c.beginPath(); c.arc(50 * u, 58 * u, 3.4 * u, 0, 7); c.fill(); } };
    let im = PIM[rb.id]; if (!im) { im = PIM[rb.id] = new Image(); im.src = rb.img; } if (im.complete && im.naturalWidth) draw(im); else { im.addEventListener('load', () => draw(im)); im.addEventListener('error', () => drawRobot2D(cv, sp, locked)); }
  }
  function drawRobot2D(cv, sp, locked) {
    const c = cv.getContext('2d'), u = cv.width / 100; c.setTransform(u, 0, 0, u, 0, 0); c.clearRect(0, 0, 100, 100); c.lineJoin = 'round'; c.lineWidth = 3; c.strokeStyle = '#241046';
    const rr = (x, y, w, h, r, f) => { c.fillStyle = f; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); c.stroke(); };
    const tri = (a, b, d, e, f, h, fill) => { c.fillStyle = fill; c.beginPath(); c.moveTo(a, b); c.lineTo(d, e); c.lineTo(f, h); c.closePath(); c.fill(); c.stroke(); };
    const ell = (x, y, rx, ry, fill, st) => { c.fillStyle = fill; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fill(); if (st !== false) c.stroke(); };
    c.fillStyle = 'rgba(0,0,0,.18)'; c.beginPath(); c.ellipse(50, 93, 28, 5, 0, 0, 7); c.fill();
    if (sp.tread === 'hover') { ell(50, 86, 22, 6, 'rgba(110,255,255,.75)'); rr(32, 78, 36, 8, 4, hex(sp.trim)); } else if (sp.tread === 'wheel') { ell(34, 85, 8, 8, '#3b4560'); ell(66, 85, 8, 8, '#3b4560'); rr(30, 76, 40, 8, 4, '#3b4560'); } else { rr(26, 77, 48, 14, 7, '#3b4560'); ell(36, 84, 3.5, 3.5, hex(sp.trim), false); ell(64, 84, 3.5, 3.5, hex(sp.trim), false); }
    rr(34, 58, 32, 22, 8, hex(sp.body)); rr(40, 66, 20, 5, 2, hex(sp.trim));
    const ears = sp.hat === 'ears', horns = sp.hat === 'horns';
    if (horns) { tri(24, 34, 30, 22, 36, 32, '#fff2d0'); tri(76, 34, 70, 22, 64, 32, '#fff2d0'); }
    if (ears) { ell(28, 30, 11, 11, hex(sp.trim)); ell(72, 30, 11, 11, hex(sp.trim)); }
    rr(22, 26, 56, 38, 15, hex(sp.body)); if (!ears && !horns) { rr(15, 36, 9, 16, 3, hex(sp.trim)); rr(76, 36, 9, 16, 3, hex(sp.trim)); }
    rr(28, 34, 44, 22, 9, hex(sp.visor)); ell(41, 45, 4.6, 4.6, hex(sp.eye), false); ell(59, 45, 4.6, 4.6, hex(sp.eye), false);
    if (sp.scarf) { rr(30, 58, 40, 8, 4, hex(sp.scarf)); rr(58, 62, 8, 14, 3, hex(sp.scarf)); }
    switch (sp.hat) {
      case 'none': c.beginPath(); c.moveTo(66, 28); c.lineTo(70, 12); c.stroke(); ell(70, 11, 4, 4, '#ff9a2e'); break;
      case 'sprout': c.beginPath(); c.moveTo(50, 27); c.lineTo(50, 16); c.stroke(); ell(42, 14, 9, 5, '#3fbf4f'); ell(58, 13, 9, 5, '#6fe07a'); break;
      case 'crystal': tri(38, 28, 44, 8, 50, 28, '#a9f0ff'); tri(48, 28, 56, 4, 64, 28, '#c9f7ff'); tri(30, 30, 33, 14, 40, 28, '#9fe0ff'); break;
      case 'spikes': tri(32, 28, 38, 12, 44, 28, hex(sp.trim)); tri(44, 28, 50, 8, 56, 28, hex(sp.trim)); tri(56, 28, 62, 12, 68, 28, hex(sp.trim)); break;
      case 'ring': c.strokeStyle = '#ff7ae0'; c.lineWidth = 4; c.beginPath(); c.ellipse(50, 20, 18, 6, 0, 0, 7); c.stroke(); c.strokeStyle = '#241046'; c.lineWidth = 3; break;
      case 'bolt': c.fillStyle = '#ffe14a'; c.beginPath(); c.moveTo(54, 2); c.lineTo(40, 20); c.lineTo(49, 20); c.lineTo(44, 32); c.lineTo(62, 14); c.lineTo(52, 14); c.closePath(); c.fill(); c.stroke(); break;
      case 'crown': c.fillStyle = '#ffcf3f'; c.beginPath(); c.moveTo(30, 28); c.lineTo(30, 10); c.lineTo(40, 20); c.lineTo(50, 6); c.lineTo(60, 20); c.lineTo(70, 10); c.lineTo(70, 28); c.closePath(); c.fill(); c.stroke(); break;
      case 'propeller': c.beginPath(); c.moveTo(50, 27); c.lineTo(50, 17); c.stroke(); rr(30, 12, 40, 6, 3, hex(sp.trim)); break;
      case 'santa': tri(26, 28, 44, 2, 72, 28, '#e8333f'); rr(24, 24, 52, 9, 4, '#fff'); ell(46, 3, 6, 6, '#fff'); break;
      case 'dome': c.fillStyle = 'rgba(190,232,255,.35)'; c.beginPath(); c.arc(50, 46, 40, 0, 7); c.fill(); c.stroke(); break;
    }
    if (locked) { c.fillStyle = 'rgba(30,10,70,.55)'; c.fillRect(0, 0, 100, 100); c.fillStyle = '#ffd43b'; c.beginPath(); c.roundRect(34, 46, 32, 26, 6); c.fill(); c.stroke(); c.lineWidth = 5; c.beginPath(); c.arc(50, 46, 10, Math.PI, 0); c.stroke(); c.fillStyle = '#241046'; c.beginPath(); c.arc(50, 58, 3.5, 0, 7); c.fill(); }
  }
  UI.drawRobot = drawRobot;

  /* ---------- build DOM ---------- */
  const SCREENS = {
    menu: () => `<div class="menu"><button class="ibtn msound" data-a="sound" id="m-snd" aria-label="Sound"></button><div class="logo" id="logo"><img src="${BH.icons.logo()}" alt="" onerror="this.style.display='none';BH.ui.applyInsets()" onload="BH.ui.applyInsets()"></div>
      <div class="mmid"><div class="mside"><button class="rbtn orange" data-a="minigames" id="m-tnt"><span class="ic">${I('mini')}</span><small>Mini games</small></button><button class="rbtn green" data-a="custom"><span class="ic">${I('mine')}</span><small>My levels</small></button></div>
      <div class="mside"><button class="rbtn red" data-a="store"><span class="ic">${I('store')}</span><small>Shop</small></button><button class="rbtn blue" data-a="settings"><span class="ic">${I('settings')}</span><small>Settings</small></button></div></div>
      <div class="mcenter" id="mcenter"><button class="btn big pulse" data-a="play" id="m-play"></button><div class="row2"><button class="btn blue sm" data-a="levels">${I('levels')}Levels</button><button class="btn green sm" data-a="robots">${I('robots')}Robots</button></div></div></div>`,
    mini: () => `<div class="panel"><div class="rib">${I('mini')}Mini games</div><div class="scroll"><div class="mgs">
      <button class="mg" style="--mc:#ff9f43;--md:#d9741a" data-a="mg:tnt"><img class="mgi" alt="" src="${(g.__EMB && g.__EMB['tnt.png']) || 'Assets/tnt.png'}" onload="this.nextElementSibling.style.display='none'" onerror="this.remove()"><svg viewBox="0 0 64 64"><rect x="22" y="22" width="20" height="34" rx="7" fill="#ff5a4a" stroke="#241046" stroke-width="3.5"/><rect x="22" y="32" width="20" height="8" fill="#fff"/><path d="M32 22c0-8 6-8 10-14" stroke="#241046" stroke-width="3.5" fill="none" stroke-linecap="round"/><circle cx="44" cy="7" r="4" fill="#ffd43b"/></svg><b>TNT Run</b><small>Tiles crumble. Last one standing wins!</small></button>
      <button class="mg" style="--mc:#4db6e5;--md:#2682ad" data-a="mg:floor"><img class="mgi" alt="" src="${(g.__EMB && g.__EMB['color-floor.png']) || 'Assets/color-floor.png'}" onload="this.nextElementSibling.style.display='none'" onerror="this.remove()"><svg viewBox="0 0 64 64"><rect x="8" y="8" width="24" height="24" rx="5" fill="#ff4fa3" stroke="#241046" stroke-width="3.5"/><rect x="34" y="8" width="22" height="24" rx="5" fill="#4db6e5" stroke="#241046" stroke-width="3.5"/><rect x="8" y="34" width="24" height="22" rx="5" fill="#4db6e5" stroke="#241046" stroke-width="3.5"/><rect x="34" y="34" width="22" height="22" rx="5" fill="#ff4fa3" stroke="#241046" stroke-width="3.5"/></svg><b>Color Floor</b><small>Paint the most tiles in 60 seconds.</small></button>
      <button class="mg" style="--mc:#65c96e;--md:#2f9a3a" data-a="mg:zone"><img class="mgi" alt="" src="${(g.__EMB && g.__EMB['zone-grab.png']) || 'Assets/zone-grab.png'}" onload="this.nextElementSibling.style.display='none'" onerror="this.remove()"><svg viewBox="0 0 64 64"><path d="M10 40c0-14 10-26 24-26s20 8 20 22-10 20-22 20S10 52 10 40z" fill="#65c96e" stroke="#241046" stroke-width="3.5"/><path d="M26 58c-6-6-4-14 4-16" stroke="#ffd43b" stroke-width="5" fill="none" stroke-linecap="round"/><circle cx="30" cy="38" r="5" fill="#fff" stroke="#241046" stroke-width="3"/></svg><b>Zone Grab</b><small>Loop around to claim land. Do not get cut!</small></button>
      </div></div><div class="row2" style="margin-top:10px"><button class="btn grey sm" data-a="menu">${I('home')}Home</button></div></div>`,
    levels: () => `<div class="panel"><div class="rib">${I('levels')}Levels</div><div class="tabs" id="tabs"></div><div class="wname" id="wname"></div><div class="scroll"><div class="grid" id="lgrid"></div></div><div class="row2" style="margin-top:10px"><button class="btn grey sm" data-a="menu">${I('home')}Home</button></div></div>`,
    store: () => `<div class="panel"><div class="rib">${I('store')}Store</div><div class="row2" style="margin-bottom:8px"><span class="chip co">${I('coin', 'sm')}<b class="v-coins"></b></span><span class="chip pw">${I('power', 'sm')}<b class="v-power"></b></span></div>${(BH.ads && BH.ads.canReward()) ? '<div class="row2" style="margin-bottom:8px"><button class="btn orange sm" data-a="rw:shop">\uD83C\uDFAC Free +100 coins</button></div>' : ''}
      <div class="tabs"><button class="tab" style="--tc:var(--o);--d:var(--o-d)" data-a="stab:robots">${I('robots', 'xs')}Robots</button><button class="tab" style="--tc:var(--b);--d:var(--b-d)" data-a="stab:themes">Blocks</button></div><div class="scroll"><div class="cards" id="cards"></div></div><div class="row2" style="margin-top:10px"><button class="btn grey sm" data-a="menu">${I('home')}Home</button></div></div>`,
    settings: () => `<div class="panel"><div class="rib">${I('settings')}Settings</div><div class="scroll" id="setrows"></div><div class="row2" style="margin-top:8px"><button class="btn green" data-a="back">${I('tick')}Done</button></div></div>`,
    pause: () => `<div class="panel"><div class="rib">${I('pause')}Paused</div><div class="stack"><button class="btn green big" data-a="resume">${I('play')}Resume</button><div class="row2"><button class="btn blue sm" data-a="restart">${I('restart')}Restart</button><button class="btn orange sm" data-a="lvls">${I('levels')}Levels</button><button class="btn blue sm" data-a="settings">${I('settings')}Settings</button><button class="btn grey sm" data-a="menu">${I('home')}Home</button></div></div></div>`,
    win: () => `<div class="conf" id="conf"></div><div class="panel" style="padding-top:44px"><div class="rib" id="wrib">Great!</div><div class="stack"><div class="stars" id="wstars">${[0, 1, 2].map(() => `<span class="star">${I('starOff', 'sf')}${I('star', 'so')}</span>`).join('')}</div>
      <div class="rew"><span class="chip co">${I('coin', 'sm')}<b id="w-coins">0</b></span><span class="chip pw">${I('power', 'sm')}<b id="w-power">0</b></span></div><div class="math" id="w-math"></div><div id="w-unl"></div>
      <div class="row2" id="w-btns"></div></div></div>`,
    lose: () => `<div class="panel" style="padding-top:44px"><div class="rib" style="background:linear-gradient(#ffb0a8,#f06a60);border-color:#b8342c;color:#fff;box-shadow:0 5px 0 #b8342c"><span id="l-rib">Out of moves</span></div><div class="stack"><div class="sad">${I('sad', 'sadi')}</div><div class="banner slam" style="font-size:clamp(28px,8vw,40px)"><span id="l-msg">No moves left!</span></div>
      <button class="btn green big pulse" data-a="restart">${I('restart')}Try again</button><button class="btn orange" id="l-rev" data-a="revive" hidden></button><button class="btn orange" id="l-easy" data-a="easybonus" hidden>${I('gift')}Easy level</button><div class="row2"><button class="btn orange sm" data-a="lvls">${I('levels')}Levels</button><button class="btn grey sm" data-a="menu">${I('home')}Home</button></div></div></div>`,
    intro: () => `<div class="panel" style="padding-top:44px"><div class="rib" id="in-rib"></div><div class="stack"><canvas class="bigcv" id="in-cv" width="240" height="240"></canvas><div class="intro-t"><canvas id="in-th" width="56" height="56"></canvas><span class="chip" id="in-name"></span></div><div class="tag" id="in-tag"></div><button class="btn green big pulse" data-a="introgo">${I('play')}Start</button></div></div>`,
    custom: () => `<div class="panel"><div class="rib">${I('mine')}My levels</div><div class="scroll"><button class="btn green big" data-a="ednew" style="width:100%">${I('mine')}New level</button><div class="cards mine" id="mine"></div>
      <div class="row2" style="margin-top:8px"><button class="btn blue sm" data-a="pastetog">Paste level text</button><button class="btn blue sm" data-a="expall">Export all</button><button class="btn blue sm" data-a="impfile">Import file</button></div><input type="file" id="impf" accept=".txt,text/plain" hidden><div id="pastebox" hidden><textarea id="cust" spellcheck="false" placeholder="# My level\ns b b\nc c a\nc c g"></textarea><button class="btn blue sm" data-a="pasteadd" style="margin:6px auto 0;display:flex">Add to my levels</button></div><div class="err" id="cust-err"></div></div><div class="row2" style="margin-top:8px"><button class="btn grey sm" data-a="menu">${I('home')}Home</button></div></div>`,
    editor: () => `<div class="panel edp"><div class="rib">${I('mine')}Level maker</div><div class="scroll"><input id="ed-name" class="tin" maxlength="24" placeholder="Level name" autocomplete="off">
      <div class="szrow"><span>Width</span><button class="sz" data-a="edsz:w:-1">-</button><b id="ed-w">4</b><button class="sz" data-a="edsz:w:1">+</button><span>Height</span><button class="sz" data-a="edsz:h:-1">-</button><b id="ed-h">4</b><button class="sz" data-a="edsz:h:1">+</button></div>
      <div class="edgrid" id="ed-grid"></div><div class="pal" id="ed-pal"></div><div class="tag" id="ed-help"></div><div class="err" id="ed-msg"></div></div>
      <div class="row2" style="margin-top:6px"><button class="btn green sm" data-a="edtest">${I('play')}Test</button><button class="btn yellow sm" data-a="edsave">${I('tick')}Save</button><button class="btn grey sm" data-a="edback">${I('back')}Back</button></div></div>`,
    boss: () => `<div class="panel mgp"><div class="rib" id="bs-rib">Boss</div><div class="mgtop"><button class="btn grey sm" data-a="levels">${I('back')}Exit</button><span class="hearts" id="bs-h"></span></div><div class="mgcv"><canvas id="bs-cv" width="450" height="660"></canvas><div class="mgres" id="bs-res" hidden></div></div><div class="tag">Tap a lane (or use arrow keys). Catch blue gems to hurt the boss. Dodge red shots.</div></div>`,
  };

  UI.init = function () {
    const r = root(); let html = '<div id="hud" hidden></div><div id="toasts"></div>'; for (const k in SCREENS) html += `<section class="screen${k === 'menu' ? ' clear' : ''}" id="sc-${k}" role="dialog" aria-modal="true" hidden>${SCREENS[k]()}</section>`;
    r.innerHTML = html; for (const k in SCREENS) UI.screens[k] = $('sc-' + k);
    buildHud(); renderSoundIcon(); r.addEventListener('click', onClick); r.addEventListener('change', (e) => { if (e.target && e.target.id === 'impf') importFile(e.target.files && e.target.files[0]); }); r.addEventListener('pointerdown', (e) => { const b = e.target.closest('[data-dir]'); if (b) { e.preventDefault(); BH.audio.unlock(); G.press(+b.dataset.dir); } });
    addEventListener('keydown', (e) => { if (e.code === 'KeyP') { if (UI.stack.length && UI.top() !== 'menu') { if (UI.top() === 'pause') act('resume'); else if (['levels', 'store', 'settings', 'community', 'custom', 'editor', 'publish'].includes(UI.top())) act(UI.top() === 'settings' ? 'back' : UI.hudOn ? 'pause' : 'menu'); } else if (UI.hudOn && !UI.stack.length) act('pause'); } });
    addEventListener('resize', () => setTimeout(applyInsets, 80)); addEventListener('orientationchange', () => setTimeout(applyInsets, 350)); if (window.visualViewport) visualViewport.addEventListener('resize', () => setTimeout(applyInsets, 120));
    G.cb.hud = hud; G.cb.queue = queue; G.cb.wallet = wallet; G.cb.win = onWin; G.cb.lose = onLose; G.cb.autoHint = (c) => BH.tutorial.onAuto(c);
    applySettings(); wallet(); edPointer(); BH.mini.bindCv();
    showMenu();
  };
  UI.top = () => UI.stack[UI.stack.length - 1];

  /* ---------- screens open/close ---------- */
  function open(name) { const s = UI.screens[name]; if (!s) return; if (BH.ads && name !== 'menu') BH.ads.stop(); if (!UI.stack.includes(name)) UI.stack.push(name); s.hidden = false; void s.offsetWidth; s.classList.add('open'); sync(); const b = s.querySelector('.btn.big,.btn'); if (b && name !== 'menu') b.focus({ preventScroll: true }); }
  function close(name) { const s = UI.screens[name]; if (!s) return; if (name === 'boss' || name === 'tnt') BH.mini.stop(); s.classList.remove('open'); const i = UI.stack.indexOf(name); if (i > -1) UI.stack.splice(i, 1); setTimeout(() => { if (!s.classList.contains('open')) s.hidden = true; }, 230); sync(); }
  function closeAll() { for (const n of UI.stack.slice()) close(n); }
  function sync() { G.overlay = UI.stack.some((n) => n !== 'menu'); applyInsets(); G.wake(); }
  UI.open = open; UI.close = close; UI.closeAll = closeAll; UI.wallet = wallet; UI.act = act;
  // Board insets come from the REAL positions of the HUD (never hard-coded), so controls can't cover the puzzle.
  function applyInsets() {
    if (!G.L) return;
    if (UI.stack.includes('menu')) { const lg = $('logo').getBoundingClientRect(), mb = $('mcenter').getBoundingClientRect(); G.setInsets(lg.bottom + 4, innerHeight - mb.top + 4, 84); return; }
    if (!UI.hudOn) return; const sb = $('subbar').getBoundingClientRect(), dk = $('deck').getBoundingClientRect(); G.setInsets(sb.bottom + 10, innerHeight - dk.top + 10);
  }
  UI.applyInsets = applyInsets;
  UI.hudMode = (on) => { UI.hudOn = on; $('hud').hidden = !on; document.body.classList.toggle('kid', !!SV.d.s.kid); if (on) { G.demoStop(); } UI._last = {}; hud(); queue(); applyInsets(); };
  UI.logoFallback = (img) => { img.style.display = 'none'; return; const d = document.createElement('div'); d.className = 'txt'; d.innerHTML = '<span>BOLT</span><span>HOP</span><div class="sub">HOP · SOLVE · CHARGE</div>'; img.replaceWith(d); applyInsets(); };
  function renderSoundIcon() { const h = I(SV.d.s.sound ? 'soundOn' : 'soundOff'); const m = $('m-snd'); if (m) m.innerHTML = h; const b = $('b-sound'); if (b) b.innerHTML = h; }

  function showMenu() { if (BH.ads) BH.ads.stop(); BH.audio.music('menu');
    G.demoStop(); closeAll(); UI.hudOn = false; $('hud').hidden = true; BH.tutorial.end(); G.autoHint = false;
    $('m-play').innerHTML = I('play') + (SV.d.unlocked > 0 ? 'CONTINUE' : 'PLAY'); open('menu'); renderSoundIcon(); wallet(); G.demoStart(); applyInsets();
  }
  UI.showMenu = showMenu;

  /* ---------- HUD (previous style: top plates + bottom deck) ---------- */
  const SK = () => `<span class="hs">${I('starOff', 'sf')}${I('star', 'so')}</span>`;
  function buildHud() {
    const K = innerHeight <= 560 ? 46 : 56, ang = S.dirAngles(); let dp = ''; const POS = ['up', 'right', 'down', 'left'];
    document.documentElement.style.setProperty('--k', K + 'px');
    for (let d = 0; d < 4; d++) dp += `<button class="k dpk d${d} ${POS[d]}" data-dir="${d}" aria-label="${POS[d]}">${arrow(ang[d])}</button>`;
    $('hud').innerHTML = `<div class="topbar" id="topbar"><div class="chip" id="h-lv">LEVEL <b id="lvn">1</b>${I('crown', 'crni')}</div><div class="chip" id="moves"><b id="mv">0</b> / <span id="mx">0</span></div><div class="chip stars" id="h-st">${SK()}${SK()}${SK()}</div><div class="sp"></div><button class="ibtn" data-a="restart" aria-label="Restart">${I('restart')}</button><button class="ibtn" id="b-sound" data-a="sound" aria-label="Sound"></button><button class="ibtn" data-a="pause" aria-label="Pause">${I('pause')}</button></div>
      <div class="subbar" id="subbar"><div class="obj" id="h-cr">${I('core', 'sm')}<em>CORES</em><span id="crn">0/0</span></div><div class="sp"></div><div class="chip co">${I('coin', 'sm')}<b class="v-coins"></b></div><div class="chip pw">${I('power', 'sm')}<b class="v-power"></b></div></div>
      <div class="hint" id="hint"></div>
      <div class="deck" id="deck"><div class="tip">TAP A NEXT TILE · ARROWS / WASD</div><div class="queue" id="queue"></div><div class="ctrl"><div id="dpad">${dp}</div><div class="rside"><button class="k orange hintb" data-a="hint" aria-label="Hint">${I('hint')}<small>HINT ${I('power', 'xs')}${CFG.economy.hintPower}</small></button><button class="k green go" id="gobtn" data-a="go" aria-label="Go">GO</button><button class="k grey undo" data-a="undo" aria-label="Undo">${I('undo')}<small>UNDO</small></button></div></div></div>`;
  }
  UI._last = {}; let hintTimer = 0;
  const put = (el, key, val, prop) => { if (UI._last[key] === val) return; UI._last[key] = val; if (prop === 'cls') return; el.textContent = val; };
  function hud() {
    if (!G.L) return; const L = G.L, used = G.movesUsed(), left = G.movesLeft(), last = UI._last;
    put($('lvn'), 'lv', (G.mode === 'campaign' ? L.gidx + 1 : G.mode === 'bonus' ? (L.bk === 'hard' ? 'HARD' : 'EASY') : G.idx + 1)); if (last.bs !== !!L.boss) { last.bs = !!L.boss; $('h-lv').classList.toggle('boss', !!L.boss); } put($('mv'), 'mv', used); put($('mx'), 'mx', kidOn() ? '∞' : G.lim());
    const full = left >= 0 && left <= 2; if (last.full !== full) { last.full = full; $('moves').classList.toggle('full', full); }
    const st = !L.par ? 3 : used <= L.par ? 3 : used <= L.par + 2 ? 2 : 1; if (last.st !== st) { last.st = st; [...$('h-st').children].forEach((e, i) => e.classList.toggle('on', i < st)); }
    const cr = $('h-cr'); if (L.nCores) { const got = L.nCores - G.coresLeft(); if (last.cr !== got + '/' + L.nCores) { last.cr = got + '/' + L.nCores; $('crn').textContent = last.cr; cr.classList.toggle('done', got === L.nCores); } cr.classList.add('on'); } else cr.classList.remove('on');
    $('hud').classList.toggle('plan', SV.d.s.mode === 'plan' && G.mode !== 'tutorial');
    const ht = used === 0 && L.hint && !kidOn() && G.mode !== 'demo' ? L.hint : ''; if (last.ht !== ht) { last.ht = ht; const h = $('hint'); clearTimeout(hintTimer); if (ht) { h.textContent = ht; h.classList.add('on'); hintTimer = setTimeout(() => h.classList.remove('on'), 4500); } else h.classList.remove('on'); }
    wallet();
  }
  const kidOn = () => SV.d.s.kid;
  let walletEls = null;
  function wallet() { if (!walletEls) walletEls = { c: [...document.querySelectorAll('.v-coins')], p: [...document.querySelectorAll('.v-power')] }; for (const e of walletEls.c) if (e.textContent !== '' + SV.d.coins) e.textContent = SV.d.coins; for (const e of walletEls.p) if (e.textContent !== '' + SV.d.power) e.textContent = SV.d.power; }
  function queue() { const q = $('queue'); if (!q) return; const ang = S.dirAngles(); q.innerHTML = G.queue.map((d) => `<span class="slot d${d}">${arrow(ang[d])}</span>`).join(''); $('hud').classList.toggle('plan', SV.d.s.mode === 'plan' && G.mode !== 'tutorial'); applyInsets(); }

  /* ---------- actions ---------- */
  const PKB = { restart: 1, next: 1, bonusdone: 1, easybonus: 1 }; let pkSkip = false;
  function watchRobot(a) {
    const id = a.split(':')[1], it = BH.robots.byId[id], P = BH.ads; if (!it || !it.ads || !P || P.busy || SV.has('robots', id)) return;
    P.rewardedBreak().then((ok) => { if (!ok) return; const d = SV.d.adp; d[id] = (d[id] | 0) + 1; SV.persist(); A().coin();
      if (d[id] >= it.ads) { SV.own('robots', id); A().buy(); equip('robots:' + id, true); toast(it.name + ' unlocked!', 'good'); renderStore('robots'); } else { toast('Ad ' + d[id] + ' / ' + it.ads, 'good'); renderStore('robots'); } });
  }
  function reward(kind) {
    const P = BH.ads; if (!P || P.busy) return; const btn = document.querySelector('[data-a="rw:' + kind + '"]'); if (btn) btn.disabled = true;
    P.rewardedBreak().then((ok) => { if (!ok) { if (btn) btn.disabled = false; return; } if (kind === 'revive') { if (G.revive()) { close('lose'); A().power(); toast('Go on!', 'good'); } return; } const n = kind === 'win' ? Math.max(0, (UI.lastWin && UI.lastWin.coins) | 0) : 100; SV.d.coins += n; SV.persist(); wallet(); A().coin(); toast('+' + n + ' coins!', 'good'); if (btn) { if (kind === 'win') btn.textContent = '\u2714 +' + n; else btn.disabled = false; } });
  }
  function act(a) {
    BH.audio.unlock(); const ci = a.indexOf(':'), v = ci < 0 ? a : a.slice(0, ci), arg = ci < 0 ? '' : a.slice(ci + 1);
    if (PKB[v] && !pkSkip && BH.ads) { BH.ads.commercialBreak().then((ok) => { if (!ok) return; pkSkip = true; try { act(a); } finally { pkSkip = false; } }); return; } /* ad break only on the way back into gameplay */
    switch (v) {
      case 'play': return play();
      case 'menu': return showMenu();
      case 'boss': G.demoStop(); return BH.mini.boss(+arg);
      case 'tntmenu': return BH.tnt3d.open();
      case 'minigames': G.demoStop(); closeAll(); open('mini'); A().tap(); return;
      case 'mg': G.demoStop(); closeAll(); BH.audio.music('fast'); return ({ tnt: () => BH.tnt3d.open(), floor: () => BH.floor.open(), zone: () => BH.zone.open() })[arg]();
      case 'levels': G.demoStop(); closeAll(); UI.back = 'levels'; renderLevels(UI.wsel != null ? UI.wsel : Math.min(Math.ceil(BH.game.total ? BH.game.total() / CFG.stageSize : 20) - 1, ((SV.d.unlocked / CFG.stageSize) | 0))); open('levels'); A().tap(); return;
      case 'lvls': closeAll(); G.stop(); UI.hudOn = false; $('hud').hidden = true; if (G.mode === 'custom') return act('custom'); if (G.mode === 'test') return openEditor(true); return act('levels');
      case 'store': G.demoStop(); closeAll(); renderStore(UI.stab || 'robots'); open('store'); A().tap(); return;
      case 'stab': renderStore(arg); A().tap(); return;
      case 'settings': UI.fromPause = UI.stack.includes('pause'); if (UI.fromPause) close('pause'); else G.demoStop(); renderSettings(); open('settings'); A().tap(); return;
      case 'back': close('settings'); if (UI.fromPause) { UI.fromPause = false; open('pause'); return; } if (!UI.stack.length && !UI.hudOn) showMenu(); return;
      case 'pause': if (!UI.hudOn) return; open('pause'); A().tap(); return;
      case 'resume': close('pause'); return;
      case 'restart': closeAll(); G.restart(); A().tap(); UI.hudMode(true); return;
      case 'undo': G.undo(); return;
      case 'hint': G.hint(); return;
      case 'go': G.go(); return;
      case 'tab': renderLevels(+arg); A().tap(); return;
      case 'lvl': return playLevel(+arg);
      case 'next': closeAll(); if (G.mode === 'campaign') { const D = SV.d.dda; if (D.w >= D.next && G.idx + 1 < G.total() && bonusPool().hard.length) { D.w = 0; D.next = 7 + ((Math.random() * 2) | 0); return startBonus('hard', G.idx + 1); } return playLevel(G.idx + 1); } G.next(); UI.hudMode(true); return;
      case 'introgo': close('intro'); return begin(UI.pendingIdx);
      case 'sound': SV.d.s.sound = !SV.d.s.sound; SV.d.s.music = SV.d.s.sound; SV.persist(); applySettings(); renderSoundIcon(); A().tap(); return;
      case 'robots': G.demoStop(); closeAll(); renderStore('robots'); open('store'); A().tap(); return;
      case 'res': SV.d.s.res = arg; SV.persist(); G.setLow(); document.querySelectorAll('#resseg button').forEach((b) => b.classList.toggle('on', b.dataset.a === 'res:' + arg)); A().tap(); return;
      case 'rw': return reward(arg);
      case 'revive': return reward('revive');
      case 'watch': return watchRobot(arg);
      case 'buy': return buy(arg);
      case 'bonusdone': { closeAll(); const D = SV.d.dda; return D.ret < G.total() ? playLevel(D.ret) : act('levels'); }
      case 'easybonus': return startBonus('easy', G.idx);
      case 'equip': return equip(arg);
      case 'tg': return toggle(arg);
      case 'reset': if (UI.resetArm) { SV.reset(); location.reload(); } else { UI.resetArm = 1; toast('Tap Erase again to delete all progress', 'bad'); setTimeout(() => (UI.resetArm = 0), 3000); } return;
      case 'retut': closeAll(); return runTutorial();
      case 'custom': G.demoStop(); closeAll(); $('cust').value = ''; $('pastebox').hidden = true; $('cust-err').textContent = ''; renderMine(); open('custom'); return;
      case 'ednew': return openEditor(false);
      case 'edit': if (edLoad(+arg)) openEditor(true); return;
      case 'edtool': E.tool = arg; edPal(); return;
      case 'edsz': { const q = arg.split(':'); edResize(q[0], +q[1]); return; }
      case 'edtest': return edTest();
      case 'edsave': return edSave();
      case 'edback': E.name = cleanName($('ed-name').value); closeAll(); return act('custom');
      case 'playmine': return playMine(+arg);
      case 'del': return delMine(+arg);
      case 'exp': return expMine(+arg);
      case 'expall': return expMine(-1);
      case 'impfile': $('impf').value = ''; $('impf').click(); return;
      case 'pastetog': $('pastebox').hidden = !$('pastebox').hidden; return;
      case 'pasteadd': return pasteAdd();
    }
  }
  function onClick(e) { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; act(b.dataset.a); }

  function play() { A().tap(); if (!SV.d.seen.tutorial) return runTutorial(); playLevel(Math.min(SV.d.unlocked, G.total() - 1)); }
  function runTutorial() { G.demoStop(); closeAll(); BH.tutorial.start(() => { SV.d.seen.tutorial = true; SV.persist(); closeAll(); playLevel(0); }); }
  function playLevel(idx) {
    if (idx >= G.total()) return showMenu(); closeAll(); const L = G.campaign[idx], w = L.world;
    if (L.num === 1 && !SV.d.seen.worlds.includes(w)) { UI.pendingIdx = idx; return showIntro(w); } begin(idx);
  }
  /* ---------- difficulty balancing: ~7-8 wins in a row -> one HARD level (2x coins); 2+ losses -> an EASY breather ---------- */
  let bpool = null;
  function bonusPool() { if (bpool) return bpool; bpool = { hard: [], easy: [] }; String(BH.bonusText || '').trim().split(/\n\s*\n/).forEach((b) => { if (/^# Challenge/.test(b)) bpool.hard.push(b); else if (/^# Breather/.test(b)) bpool.easy.push(b); }); return bpool; }
  function startBonus(kind, ret) {
    const pool = bonusPool()[kind], D = SV.d.dda; if (!pool.length) return playLevel(ret); const L = LG.parsePack(pool[(D.bonus | 0) % pool.length]).levels[0]; if (!L) return playLevel(ret);
    const base = G.campaign[Math.min(ret, G.total() - 1)] || G.campaign[0]; L.world = base.world; L.num = 0; L.bk = kind; D.ret = ret; SV.persist(); closeAll(); G.demoStop(); BH.tutorial.end(); G.autoHint = false; G.noLose = false; G.startPack([L], 'bonus', kind); UI.hudMode(true); 
    toast(kind === 'hard' ? 'Challenge level! Double coins' : 'Easy breather - relax!', kind === 'hard' ? 'good' : '');
  }
  function begin(idx) { BH.audio.music('play'); SV.d.plays = (SV.d.plays | 0) + 1; closeAll(); G.demoStop(); BH.tutorial.end(); G.autoHint = false; G.noLose = false; G.start(idx); UI.hudMode(true); }
  function showIntro(w) {
    const W = BH.worldOf(w), rb = BH.robots.get(W.robot); UI.screens.intro.style.setProperty('--accent', W.accent); $('in-rib').textContent = W.name;
    drawRobot($('in-cv'), rb.spec, !SV.has('robots', rb.id)); S.drawThemePreview($('in-th'), W.theme); $('in-name').innerHTML = I('robots', 'xs') + rb.name; $('in-tag').textContent = SV.has('robots', rb.id) ? '' : 'Clear level ' + CFG.stageSize + ' of this stage to win this robot';
    SV.d.seen.worlds.push(w); SV.persist(); G.demoStop(); UI.hudOn = false; $('hud').hidden = true; open('intro'); A().whoosh(); S.setWorld(w); G.wake();
  }

  /* ---------- levels grid ---------- */
  function renderLevels(w) {
    UI.wsel = w; const per = CFG.stageSize; let tabs = '', first = w * per; const nW = Math.ceil(G.total() / per);
    for (let i = 0; i < nW; i++) { const W = BH.worldOf(i); tabs += `<button class="tab${i === w ? ' on' : ''}${i * per > SV.d.unlocked ? ' lock' : ''}" style="--tc:${W.accent}" data-a="tab:${i}">${i * per > SV.d.unlocked ? I('lock', 'xs') : i + 1}</button>`; }
    $('tabs').innerHTML = tabs; const W = BH.worldOf(w); $('wname').textContent = W.name; UI.screens.levels.style.setProperty('--accent', W.accent); let g2 = '';
    for (let k = 0; k < per; k++) { const gi = first + k, L = G.campaign[gi]; if (!L) break; const lock = gi > SV.d.unlocked, st = SV.stars(gi), cur = gi === SV.d.unlocked;
      g2 += `<button class="lvl${lock ? ' lock' : ''}${cur ? ' cur' : ''}${L.boss ? ' boss' : ''}" style="--lc:${W.accent}" data-a="lvl:${gi}">${L.boss ? I('crown', 'bossi') : ''}${lock ? I('lock', 'sm') : k + 1}<small>${lock ? '' : [0, 1, 2].map((q) => I(q < st ? 'star' : 'starOff', 'xs')).join('')}</small></button>`; }
    if (G.total() >= first + per) { const done = SV.d.boss[w], open2 = SV.stars(first + per - 1) > 0; g2 += `<button class="lvl bossb${done ? ' done' : ''}${open2 ? '' : ' lock'}" ${open2 ? 'data-a="boss:' + w + '"' : 'disabled'}>${I('crown', 'sm')}<span>BOSS</span>${done ? I('tick', 'xs') : open2 ? '' : I('lock', 'xs')}</button>`; }
    $('lgrid').innerHTML = g2;
  }

  /* ---------- store ---------- */
  function renderStore(tab) {
    UI.stab = tab; document.querySelectorAll('#sc-store .tab').forEach((t) => t.classList.toggle('on', t.dataset.a === 'stab:' + tab)); const kind = tab, list = kind === 'robots' ? BH.robots.list : BH.themes.list, eq = SV.d.equip[kind === 'robots' ? 'robot' : 'theme'];
    let h = ''; list.forEach((it) => { const owned = SV.has(kind, it.id), seasonOk = BH.seasonOn(it.season); if (it.season && !seasonOk && !owned) return; let btn;
      if (owned) btn = eq === it.id ? `<button class="btn green sm" disabled>${I('tick', 'xs')}In use</button>` : `<button class="btn blue sm" data-a="equip:${kind}:${it.id}">Use</button>`;
      else if (it.price) btn = `<button class="btn ${it.price.coins ? 'yellow' : 'teal'} sm" data-a="buy:${kind}:${it.id}">${it.price.coins ? I('coin', 'xs') + it.price.coins : I('power', 'xs') + it.price.power}</button>` + (it.ads && (BH.ads && BH.ads.canReward()) ? `<button class="btn orange sm" data-a="watch:${kind}:${it.id}">\uD83C\uDFAC ${(SV.d.adp[it.id] | 0)}/${it.ads}</button>` : '');
      else btn = `<button class="btn sm" disabled>${I('lock', 'xs')}${it.stage ? 'Stage ' + it.stage : 'Locked'}</button>`;
      h += `<div class="card${eq === it.id ? ' eq' : ''}"><canvas width="96" height="96" data-pv="${kind}:${it.id}"></canvas><b>${it.name}</b>${it.season ? '<span class="tag">Christmas</span>' : ''}${btn}</div>`; });
    $('cards').innerHTML = h; wallet();
    // lazy previews: draw only the cards that exist, one per frame batch
    const cvs = [...document.querySelectorAll('#cards canvas')]; (function step() { const c = cvs.splice(0, 4); c.forEach((cv) => { const [k, id] = cv.dataset.pv.split(':'); if (k === 'robots') drawRobot(cv, BH.robots.get(id).spec, !SV.has('robots', id) && !BH.robots.get(id).price); else S.drawThemePreview(cv, id); }); if (cvs.length) requestAnimationFrame(step); })();
  }
  function buy(a) { const [kind, id] = a.split(':'), it = (kind === 'robots' ? BH.robots : BH.themes).byId[id]; if (!it || !it.price) return; const pr = it.price;
    if (!SV.spend(pr)) { A().deny(); toast(pr.coins ? 'Not enough coins' : 'Not enough power', 'bad'); return; } SV.own(kind, id); A().buy(); equip(a, true); toast('Bought!', 'good'); }
  function equip(a, silent) { const [kind, id] = a.split(':'); SV.d.equip[kind === 'robots' ? 'robot' : 'theme'] = id; SV.persist(); if (kind === 'robots') S.setRobot(id); else S.setTheme(id); if (!silent) A().pop(); renderStore(kind); G.wake(); }

  /* ---------- settings ---------- */
  const SET = [['sound', 'Sound effects', 'Taps, hops and wins'], ['music', 'Music', 'Background tunes'], ['low', 'Low power mode', 'Smoother on old phones'], ['reduce', 'Less motion', 'Fewer animations'], ['plan', 'Plan mode', 'Line up moves, then press GO'], ['kid', 'Kid mode', 'Unlimited moves and free hints']];
  function renderSettings() {
    const d = SV.d.s; $('setrows').innerHTML = SET.map(([k, t, sub]) => `<label class="row"><span class="rt">${t}<small>${sub}</small></span><input class="tg" type="checkbox" data-a="tg:${k}" ${(k === 'plan' ? d.mode === 'plan' : d[k]) ? 'checked' : ''}></label>`).join('')

      + `<div class="row resrow"><span class="rt">Picture quality<small>Auto picks the best for your device (now: ${G.autoRes()})</small></span></div><div class="seg" id="resseg">${[['auto', 'Auto'], ['low', 'Low'], ['med', 'Medium'], ['high', 'High']].map(([k, n]) => `<button class="${d.res === k ? 'on' : ''}" data-a="res:${k}">${n}</button>`).join('')}</div><div class="rules"><b>How rewards work</b><span>Clear a level: ${CFG.economy.baseCoins} coins. Each star: ${CFG.economy.coinsPerStar} coins. Each coin tile: ${CFG.economy.coinPickup}. Each core: ${CFG.economy.powerPerCore} power. 3 stars: +${CFG.economy.powerThreeStar} power. Replays pay half. A hint costs ${CFG.economy.hintPower} power.</span></div><div class="row2"><button class="btn blue sm" data-a="retut">Replay tutorial</button><button class="btn red sm" data-a="reset">Erase progress</button></div>`;
    document.querySelectorAll('#setrows .tg').forEach((c) => c.addEventListener('change', () => toggle(c.dataset.a.split(':')[1], c.checked)));
  }
  function toggle(k, v) { const d = SV.d.s; if (k === 'plan') d.mode = v ? 'plan' : 'direct'; else d[k] = v; if (k === 'low') d.lowSet = true; SV.persist(); applySettings(); if (k === 'plan') { G.queue = []; queue(); hud(); } if (k === 'kid') hud(); A().tap(); }
  function applySettings() { const d = SV.d.s; BH.audio.setSfx(d.sound); BH.audio.setMusic(d.music); document.body.classList.toggle('low', d.low); document.body.classList.toggle('reduce', d.reduce); document.body.classList.toggle('kid', d.kid); G.setLow(); }

  /* ---------- win / lose ---------- */
  function onWin(r) {
    if (G.mode === 'demo') { setTimeout(() => { if (!G.demoOff && G.mode === 'demo') G.demoStart(); }, 700); return; }
    if (G.mode === 'tutorial') { A().star(2); toast('Nice!', 'good'); setTimeout(() => BH.tutorial.advance(), 700); return; }
    if (G.mode === 'test') { E.verified = true; A().win(); toast('Cleared! Tap Save', 'good'); setTimeout(() => { G.stop(); openEditor(true); }, 900); return; }
    UI.lastWin = r; { const D = SV.d.dda; if (G.mode === 'campaign') { D.w++; D.l = 0; } else if (G.mode === 'bonus') { D.bonus++; if (G.L.bk === 'easy') D.l = 0; } SV.persist(); }
    const sc = UI.screens.win, W = CFG.worlds[G.L.world || 0]; sc.style.setProperty('--accent', W.accent); const st = [...sc.querySelectorAll('.star')]; st.forEach((s, i) => { s.classList.remove('on'); s.style.setProperty('--i', i); });
    $('w-coins').textContent = '0'; $('w-power').textContent = '0'; $('w-unl').innerHTML = ''; $('wrib').textContent = G.mode === 'bonus' ? (G.L.bk === 'hard' ? 'Challenge cleared!' : 'Nice!') : r.stars === 3 ? 'Perfect!' : 'Great!'; $('w-math').innerHTML = winMath(r);
    let b = ''; if (G.mode === 'bonus') b += `<button class="btn green big pulse" data-a="bonusdone">${I('play')}Continue</button>`; else if (G.mode === 'campaign' && G.L.num === CFG.stageSize) b += `<button class="btn red big pulse" data-a="boss:${G.L.world}">${I('crown')}${SV.d.boss[G.L.world] ? 'Boss again' : 'Boss fight!'}</button>` + (SV.d.boss[G.L.world] && r.hasNext ? '<button class="btn green sm" data-a="next">' + I('play') + 'Next</button>' : ''); else if (r.hasNext) b += `<button class="btn green big pulse" data-a="next">${I('play')}Next</button>`; else b += `<div class="banner" style="font-size:30px">${I('cup', 'cupi')}All done!</div>`; if ((BH.ads && BH.ads.canReward()) && r.coins > 0) b += '<button class="btn orange sm" data-a="rw:win">\uD83C\uDFAC x2 coins</button>'; if (G.mode !== 'bonus') b += `<button class="btn blue sm" data-a="restart">${I('restart')}Retry</button><button class="btn orange sm" data-a="lvls">${I('levels')}Levels</button>`; $('w-btns').innerHTML = b;
    // confetti (short, finite)
    const cf = $('conf'); cf.innerHTML = ''; if (!SV.d.s.reduce && !G.isLow()) { const cols = ['#ff4fa3', '#ffd23d', '#3fd16a', '#3aa9ff', '#8f5bff', '#ff9a2e']; for (let i = 0; i < 16; i++) { const e = document.createElement('i'); e.style.cssText = `left:${Math.random() * 100}%;--x:${(Math.random() - .5) * 160}px;--d:${1.6 + Math.random() * 1.4}s;--dl:${Math.random() * 0.5}s;--cc:${cols[i % 6]}`; cf.appendChild(e); } }
    G.overlay = true; open('win'); for (let i = 0; i < r.stars; i++) setTimeout(() => { st[i].classList.add('on'); A().star(i); }, 350 + i * 300);
    const t0 = 350 + r.stars * 300; countUp($('w-coins'), r.coins, 700, t0); countUp($('w-power'), r.power, 500, t0 + 200); setTimeout(() => A().coin(), t0 + 100);
    r.unlocks.forEach((u, i) => { setTimeout(() => { const it = u.kind === 'robot' ? BH.robots.byId[u.id] : BH.themes.byId[u.id], d = document.createElement('div'); d.className = 'unl'; d.innerHTML = '<canvas width="64" height="64"></canvas><span>' + I('gift', 'xs') + 'New: ' + it.name + '</span>'; $('w-unl').appendChild(d); const cv = d.firstChild; if (u.kind === 'robot') drawRobot(cv, it.spec); else S.drawThemePreview(cv, u.id); A().unlock(); }, t0 + 700 + i * 500); });
    UI.hudOn = true;
  }
  function winMath(r) { const E2 = CFG.economy, n = (v) => '<b>' + v + '</b>', row = (a, b) => `<div><span>${a}</span>${b}</div>`; let h = row('Level clear', n('+' + E2.baseCoins)) + row('Stars ' + r.stars + ' x ' + E2.coinsPerStar, n('+' + r.stars * E2.coinsPerStar)); if (r.coinsGot) h += row('Coin tiles ' + r.coinsGot + ' x ' + E2.coinPickup, n('+' + r.coinsGot * E2.coinPickup)); if (!r.first) h += row('Replay: half coins', ''); if (r.cores) h += row('Cores ' + r.cores + ' x ' + E2.powerPerCore + ' power', n('+' + r.cores * E2.powerPerCore)); if (r.stars === 3) h += row('3 stars power bonus', n('+' + E2.powerThreeStar)); return h; }
  function onLose(r) {
    { const f = r && r.why, a = $('l-rib'), m = $('l-msg'); if (a && m) { a.textContent = f === 'fell' ? 'Oops!' : f === 'spiked' ? 'Ouch!' : 'Out of moves'; m.textContent = f === 'fell' ? 'You fell off!' : f === 'spiked' ? 'Spikes got you!' : 'No moves left!'; } }
    if (G.mode === 'demo' || G.mode === 'tutorial') return; G.overlay = true; const D = SV.d.dda; if (G.mode === 'campaign') { D.l++; D.w = 0; SV.persist(); }
    const e = $('l-easy'); if (e) e.hidden = !(G.mode === 'campaign' && D.l >= 2);
    { const rv = $('l-rev'); if (rv) { rv.hidden = !((BH.ads && BH.ads.canReward()) && (G.revived | 0) < 1); rv.disabled = false; rv.innerHTML = '\uD83C\uDFAC ' + (r && (r.why === 'fell' || r.why === 'spiked') ? 'Revive' : '+5 moves'); } }
    G.overlay = true; open('lose');
  }

  /* ---------- custom + community ---------- */
  /* ---------- level maker (creative mode): tap or drag to paint, saved as normal levels.txt text ---------- */
  const spk = (c) => `<svg viewBox="0 0 24 24" class="spk"><path d="M3 20L12 4l9 16z" fill="${c}" stroke="#241046" stroke-width="2" stroke-linejoin="round"/></svg>`;
  const TOOLS = [['b', 'Block'], ['a', 'Cracked'], ['d', 'Stone'], ['u', 'Spring'], ['c', 'Hole'], ['s', 'Start'], ['g', 'Battery'], ['e', 'Core'], ['o', 'Coin'], ['x', 'Spike odd'], ['y', 'Spike even'], ['1', 'Portal 1'], ['2', 'Portal 2'], ['3', 'Portal 3'], ['4', 'Portal 4']];
  const HELP = { d: 'Stone tile. Survives one more hop than a normal tile.', u: 'Spring tile. Bounces you one tile further in the same direction.', b: 'Normal tile. Breaks after you step off it.', a: 'Cracked tile. Breaks after 1 step off.', c: 'Empty hole (also works as eraser).', s: 'Where Bolt starts. Only one.', g: 'The battery goal. Only one.', e: 'Core. Collect all before the battery.', o: 'Coin tile. +1 coin.', x: 'Spikes hurt on odd moves.', y: 'Spikes hurt on even moves.', 1: 'Portal pair: place two with the same number.', 2: 'Portal pair: place two with the same number.', 3: 'Portal pair: place two with the same number.', 4: 'Portal pair: place two with the same number.' };
  function cellHTML(ch) {
    switch (ch) { case 'a': return '<svg viewBox="0 0 24 24" class="spk"><path d="M4 6l6 5-3 3 7 3-2 3" fill="none" stroke="#7a3d00" stroke-width="2.4" stroke-linecap="round"/></svg>'; case 'd': return '<b>D</b>'; case 'u': return '<b>\u2191</b>'; case 's': return '<b>S</b>'; case 'g': return '<b>G</b>'; case 'e': return I('core', 'cell'); case 'o': return I('coin', 'cell');
      case 'x': return spk('#ff6b6b'); case 'y': return spk('#b58cff'); case '1': case '2': case '3': case '4': return '<b>' + ch + '</b>'; default: return ''; }
  }
  const E = UI.ed = { name: '', w: 4, h: 4, cells: [], tool: 'b', idx: -1 };
  const VK = 'bolthop.ver.v1'; let ver = {}; try { ver = JSON.parse(BH.store.get(VK)) || {}; } catch (e) {}
  const verSave = () => { try { BH.store.set(VK, JSON.stringify(ver)); } catch (e) {} };
  const cleanName = (n) => String(n || '').replace(/[|#\r\n]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 24) || 'My level';
  function getMine() { return String(SV.d.custom || '').replace(/\r/g, '').split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean).map((b) => { const hd = b.split('\n').find((l) => l.trim()[0] === '#') || '', p = hd.slice(1).split('|').map((x) => x.trim()), o = { text: b, name: p[0] || 'Level', par: 0 }; p.forEach((x) => { if (/^par\s*=/i.test(x)) o.par = parseInt(x.split('=')[1], 10) || 0; }); const rows = b.split('\n').filter((l) => l.trim() && l.trim()[0] !== '#' && l.trim().slice(0, 2) !== '//'); o.h = rows.length; o.w = rows.reduce((m, l) => Math.max(m, (/\s/.test(l.trim()) ? l.trim().split(/\s+/) : l.trim().split('')).length), 0); return o; }); }
  function setMine(list) { const t = list.map((x) => x.text).join('\n\n'); if (t.length > 20000) return false; SV.d.custom = t; SV.persist(); return true; }
  function edNew() { E.verified = false; E.name = ''; E.w = 4; E.h = 4; E.cells = Array(16).fill('c'); for (let x = 0; x < 4; x++) E.cells[x] = 'b'; E.cells[0] = 's'; E.cells[15] = 'g'; E.cells[12] = 'b'; E.cells[13] = 'b'; E.cells[14] = 'b'; E.cells[3] = 'b'; E.cells[7] = 'b'; E.cells[11] = 'b'; E.tool = 'b'; E.idx = -1; }
  function edLoad(i) {
    const m = getMine()[i]; if (!m) return false; const rows = m.text.split('\n').map((l) => l.trim()).filter((l) => l && l[0] !== '#' && l.slice(0, 2) !== '//').map((l) => (/\s/.test(l) ? l.split(/\s+/) : l.split('')).map((t) => t.toLowerCase()));
    const w = rows.reduce((a, r) => Math.max(a, r.length), 0), h = rows.length; if (w > 7 || h > 7 || w < 1 || h < 1) { toast('Too big to edit (max 7x7)', 'bad'); return false; }
    E.w = Math.max(2, w); E.h = Math.max(2, h); E.cells = Array(E.w * E.h).fill('c'); rows.forEach((r, z) => r.forEach((t, x) => { E.cells[z * E.w + x] = TOOLS.some((q) => q[0] === t) ? t : 'c'; })); E.name = m.name; E.idx = i; E.tool = 'b'; return true;
  }
  function edBody() { const rows = []; for (let z = 0; z < E.h; z++) rows.push(E.cells.slice(z * E.w, z * E.w + E.w).join(' ')); return rows.join('\n'); }
  // validates, solves and returns the final level text, or null (message shown)
  function edBuild() {
    const msg = $('ed-msg'); msg.textContent = ''; E.name = cleanName($('ed-name').value); const body = edBody(), r = LG.parsePack('# ' + E.name + '\n' + body);
    if (!r.levels.length || r.errors.length) { msg.textContent = (r.errors[0] || 'Empty level').replace(/^Level \d+ \([^)]*\):\s*/, ''); A().deny(); return null; }
    const L = r.levels[0], sol = LG.solve(L, 22, 60000); let head = '# ' + E.name;
    if (sol.path) head += ' | limit=' + (sol.path.length + 2) + ' | par=' + sol.path.length; else if (!sol.capped) { msg.textContent = 'This level cannot be solved. Check the path to the battery.'; A().deny(); return null; }
    return { text: head + '\n' + body, par: sol.path ? sol.path.length : 0 };
  }
  function edGrid() {
    const g2 = $('ed-grid'); g2.style.setProperty('--gw', E.w); $('ed-w').textContent = E.w; $('ed-h').textContent = E.h;
    g2.innerHTML = E.cells.map((c, i) => `<div class="ec t-${c}" data-i="${i}">${cellHTML(c)}</div>`).join('');
  }
  function edPal() { $('ed-pal').innerHTML = TOOLS.map(([k, n]) => `<button class="pt${E.tool === k ? ' on' : ''}" data-a="edtool:${k}"><span class="ec t-${k}">${cellHTML(k)}</span><small>${n}</small></button>`).join(''); $('ed-help').textContent = HELP[E.tool] || ''; }
  function edRender() { $('ed-name').value = E.name; edGrid(); edPal(); $('ed-msg').textContent = ''; }
  function edPaint(i) {
    const ch = E.tool; if (E.cells[i] === ch) return; if (ch === 's' || ch === 'g') E.cells.forEach((c, k) => { if (c === ch) E.cells[k] = 'c'; });
    E.verified = false; E.cells[i] = ch; edGrid(); const m = $('ed-msg'); if (m) m.textContent = '';
  }
  function edPointer() {
    const g2 = $('ed-grid'); let down = false, last = -1;
    const at = (e) => { const el = document.elementFromPoint(e.clientX, e.clientY), c = el && el.closest && el.closest('.ec[data-i]'); return c ? +c.dataset.i : -1; };
    g2.addEventListener('pointerdown', (e) => { const i = at(e); if (i < 0) return; down = true; last = i; e.preventDefault(); edPaint(i); A().tap(); });
    g2.addEventListener('pointermove', (e) => { if (!down) return; const i = at(e); if (i >= 0 && i !== last) { last = i; if (E.tool !== 's' && E.tool !== 'g') edPaint(i); } });
    const up = () => { down = false; last = -1; }; addEventListener('pointerup', up); addEventListener('pointercancel', up);
  }
  function openEditor(keep) { G.demoStop(); closeAll(); G.stop(); UI.hudOn = false; $('hud').hidden = true; if (!keep) edNew(); edRender(); open('editor'); }
  function edResize(k, d) { const nw = k === 'w' ? Math.max(2, Math.min(7, E.w + d)) : E.w, nh = k === 'h' ? Math.max(2, Math.min(7, E.h + d)) : E.h; if (nw === E.w && nh === E.h) return; const nc = Array(nw * nh).fill('c'); for (let z = 0; z < Math.min(nh, E.h); z++) for (let x = 0; x < Math.min(nw, E.w); x++) nc[z * nw + x] = E.cells[z * E.w + x]; E.w = nw; E.h = nh; E.cells = nc; E.verified = false; edGrid(); }
  function edTest() { const b = edBuild(); if (!b) return; E.name = cleanName($('ed-name').value); const r = LG.parsePack(b.text), L = r.levels[0]; L.world = 0; L.num = 1; E.testText = b.text; E.verified = false; closeAll(); G.demoStop(); G.autoHint = false; G.startPack([L], 'test', E.name); UI.hudMode(true); toast('Reach the battery to unlock Share', ''); }
  function edSave() {
    const b = edBuild(); if (!b) return; const list = getMine(), it = { text: b.text, name: E.name, par: b.par };
    if (E.idx >= 0 && list[E.idx]) { const old = list[E.idx]; if (old.name !== E.name && ver[old.name]) { delete ver[old.name]; } list[E.idx] = it; } else { E.idx = list.length; list.push(it); }
    if (!setMine(list)) { $('ed-msg').textContent = 'Storage full. Delete an old level first.'; A().deny(); list.pop(); E.idx = -1; return; }
    if (E.verified && E.testText && E.testText.split('\n').slice(1).join('\n') === b.text.split('\n').slice(1).join('\n')) { ver[E.name] = 1; verSave(); }
    toast('Saved in My levels', 'good'); A().star(2);
  }
  function renderMine() {
    const l = getMine(); $('mine').innerHTML = l.map((m, i) => `<div class="card mrow"><div class="mi"><b>${m.name.replace(/[<>&]/g, '')}</b><small>${m.w}x${m.h}${m.par ? ' · par ' + m.par : ''}${ver[m.name] ? ' · cleared' : ''}</small></div><div class="mb"><button class="btn green sm" data-a="playmine:${i}">${I('play')}Play</button><button class="btn blue sm" data-a="edit:${i}">${I('mine')}Edit</button><button class="btn grey sm" data-a="exp:${i}">Export</button><button class="btn red sm" data-a="del:${i}">Delete</button></div></div>`).join('') || '<div class="tag" style="text-align:center;padding:10px">No levels yet. Tap New level to build one.</div>';
  }
  function playMine(i) { const m = getMine()[i]; if (!m) return; const r = LG.parsePack(m.text); if (!r.levels.length) { toast('This level has an error', 'bad'); return; } r.levels.forEach((L) => { L.world = 0; L.num = 1; }); closeAll(); G.demoStop(); G.autoHint = false; G.startPack(r.levels, 'custom', m.name); UI.hudMode(true); }
  function delMine(i) { const l = getMine(); if (!l[i]) return; if (UI.delArm !== i) { UI.delArm = i; toast('Tap Delete again to remove', 'bad'); setTimeout(() => { if (UI.delArm === i) UI.delArm = -1; }, 3000); return; } UI.delArm = -1; delete ver[l[i].name]; verSave(); l.splice(i, 1); setMine(l); renderMine(); }
  function dl(t, nm) { try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type: 'text/plain' })); a.download = nm + '.txt'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); } catch (e) { toast('Download not supported here', 'bad'); } }
  function expMine(i) { const l = getMine(); if (!l.length) { toast('No levels yet', 'bad'); return; } const t = i < 0 ? l.map((m) => m.text).join('\n\n') : (l[i] && l[i].text); if (!t) return; dl(t, i < 0 ? 'my-levels' : (l[i].name || 'level').replace(/[^\w\- ]/g, '').replace(/\s+/g, '-') || 'level'); }
  function importFile(f) { if (!f) return; const r = new FileReader(); r.onload = () => { $('cust').value = String(r.result || '').slice(0, 200000); pasteAdd(); }; r.readAsText(f); }
  function pasteAdd() { const t = $('cust').value, r = LG.parsePack(t), er = $('cust-err'); if (!r.levels.length || r.errors.length) { er.textContent = r.errors[0] || 'Nothing to add'; A().deny(); return; } const list = getMine(); t.replace(/\r/g, '').split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean).forEach((b) => list.push({ text: b })); if (!setMine(list)) { er.textContent = 'Storage full. Delete an old level first.'; return; } er.textContent = ''; $('cust').value = ''; $('pastebox').hidden = true; renderMine(); toast('Added', 'good'); }

  /* instant buttons for full-window mini games: fire on finger-up (no 300 ms wait, works while the page is busy), then swallow the ghost click */
  let swallow = 0; document.addEventListener('click', (e) => { if (performance.now() < swallow) { e.stopPropagation(); e.preventDefault(); } }, true);
  BH.fastTap = (root, fn) => { let dn = null; root.addEventListener('pointerdown', (e) => { dn = e.target.closest('[data-t]'); }, true); root.addEventListener('pointerup', (e) => { const b = e.target.closest('[data-t]'); if (!b || b !== dn) return; dn = null; swallow = performance.now() + 450; fn(b.dataset.t); }, true); root.addEventListener('click', (e) => { const b = e.target.closest('[data-t]'); if (b) fn(b.dataset.t); }); };
})(window);
