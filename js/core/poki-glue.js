/* Poki glue: mute + block input during ads, stop gameplay when the tab is hidden, wrap first real input as gameplayStart. */
(function (g) {
  const BH = g.BH, P = g.Poki; if (!P) return;
  let shield = null;
  P.onBreak(
    () => { try { BH.audio.setMuted(true); } catch (e) { } if (!shield) { shield = document.createElement('div'); shield.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(10,16,40,.35);touch-action:none'; ['pointerdown', 'pointerup', 'click', 'touchstart'].forEach((t) => shield.addEventListener(t, (e) => { e.stopPropagation(); e.preventDefault(); }, { passive: false })); } document.body.appendChild(shield); },
    () => { try { BH.audio.setMuted(false); } catch (e) { } if (shield && shield.parentNode) shield.parentNode.removeChild(shield); }
  );
  document.addEventListener('visibilitychange', () => { if (document.hidden) P.stop(); });
  const G = BH.game, UI = BH.ui;
  const live = () => UI.hudOn && !G.overlay && G.mode !== 'demo';
  for (const k of ['press', 'tap', 'go']) {
    const o = G[k]; if (!o) continue;
    G[k] = function () { const r = o.apply(this, arguments); if (live() && (G.busy || (G.queue && G.queue.length))) P.start(); return r; };
  }
})(window);
