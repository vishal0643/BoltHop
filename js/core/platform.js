/* Plain platform layer: no SDK, no ads. Saves to localStorage; reward buttons are hidden. */
(function (g) {
  const BH = g.BH = g.BH || {};
  const SCRIPTS = ['js/vendor/three-lite.js', 'js/config.js', 'js/core/logic.js', 'js/core/save.js', 'js/core/audio.js', 'js/data/robots.js', 'js/data/themes.js', 'js/game/scene.js', 'js/game/game.js', 'js/ui/icons.js', 'js/ui/ui.js', 'js/ui/tutorial.js', 'js/ui/minigames.js', 'js/game/tnt3d.js', 'js/game/arena.js', 'js/game/boss3d.js', 'js/game/floor.js', 'js/game/zone.js', 'levels/levels.js', 'js/main.js'];
  BH.store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { } }
  };
  BH.ads = { busy: false, canReward() { return false; }, start() { }, stop() { }, commercialBreak() { return Promise.resolve(true); }, rewardedBreak() { return Promise.resolve(false); } };
  const load = (src) => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.async = false; s.onload = res; s.onerror = () => rej(new Error('load ' + src)); document.body.appendChild(s); });
  (async () => {
    for (let i = 0; i < SCRIPTS.length; i++) { await load(SCRIPTS[i]); if (g.__lp) g.__lp(0.25 + 0.6 * (i + 1) / SCRIPTS.length); }
  })();
})(window);
