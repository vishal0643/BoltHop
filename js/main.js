/* Boot: read levels.txt (live when hosted, built-in copy offline), build scene, open the main menu. */
(function (g) {
  const BH = g.BH; document.title = BH.CONFIG.name; let started = false;
  function start(text) {
    if (started) return; started = true; (BH.icons ? BH.icons.prep() : Promise.resolve()).then(() => boot(text));
  }
  function boot(text) {
 const r = BH.game.loadCampaign(text);
    if (g.Poki) g.Poki.init();
    BH.game.boot(document.getElementById('c'), document.getElementById('app')); BH.game.bindCanvas(document.getElementById('c')); BH.ui.init();
    if (r.errors.length) setTimeout(() => BH.ui.toast('levels.txt: ' + r.errors[0], 'bad'), 600);
    if (g.__ldone) g.__ldone();
    if (g.Poki) g.Poki.init().then(() => g.Poki.loadingFinished());
  }
  start(BH.levelText);   // the 500 levels are built in (levels/levels.js, generated from levels.txt)
})(window);
