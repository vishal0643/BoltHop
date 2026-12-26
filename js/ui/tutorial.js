/* Wordless tutorial: 3 tiny scripted levels. A glowing tile + bouncing hand always shows the next hop. */
(function (g) {
  const BH = g.BH = g.BH || {}, LG = BH.logic;
  const TXT = `# 1
s b g

# 2
s b b
c c b
c c g

# 3
s b e
c c b
g b b`;
  let levels = [], hand = null, active = false, done = null;
  function place(cell) {
    if (!hand) { hand = document.createElement('div'); hand.id = 'hand'; hand.innerHTML = '<span></span>'; document.getElementById('ui').appendChild(hand); }
    if (cell < 0 || !active) { hand.style.display = 'none'; return; }
    const p = BH.scene.cellToScreen(BH.game.L, cell, 0.2); hand.style.display = ''; hand.style.transform = 'translate(' + (p.x - 30) + 'px,' + (p.y - 8) + 'px)';
  }
  BH.tutorial = {
    start(onDone) {
      levels = LG.parsePack(TXT).levels; levels.forEach((L, i) => { L.world = 0; L.num = i + 1; L.limit = 0; L.par = 0; });
      active = true; done = onDone; const G = BH.game; G.autoHint = true; G.noLose = true; G.startPack(levels, 'tutorial', 'tutorial'); BH.ui.hudMode(true);
    },
    onAuto(cell) { place(cell); },
    // called by ui when a tutorial level is won
    advance() {
      const G = BH.game; if (G.idx + 1 < levels.length) { G.next(); return; }
      this.end(); if (done) done();
    },
    end() { active = false; const G = BH.game; G.autoHint = false; G.noLose = false; place(-1); },
    get active() { return active; },
  };
})(window);
