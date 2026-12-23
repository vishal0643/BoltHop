/* Guarded wrapper around PokiSDK. Load after poki-sdk.js and before game scripts. */
(function () {
  'use strict';
  let playing = false, busy = false, loaded = false, initPromise = null;
  let onStart = () => {}, onEnd = () => {};

  const sdk = () => window.PokiSDK;
  const safe = (fn) => { try { return fn(); } catch (e) { console.warn(e); } };

  // Keys that would scroll the Poki page. Text fields keep their normal behaviour.
  const typing = (el) => el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
  window.addEventListener('keydown', (ev) => {
    if (!typing(ev.target) && ['ArrowDown', 'ArrowUp', ' '].includes(ev.key)) ev.preventDefault();
    if (busy) ev.stopImmediatePropagation();
  }, true);
  // Add data-scroll to any in-game list that must scroll with the wheel.
  window.addEventListener('wheel', (ev) => {
    if (!(ev.target.closest && ev.target.closest('[data-scroll]'))) ev.preventDefault();
  }, { passive: false });

  function start() {
    if (playing || busy) return;
    playing = true;
    safe(() => sdk() && sdk().gameplayStart());
  }

  function stop() {
    if (!playing || busy) return;
    playing = false;
    safe(() => sdk() && sdk().gameplayStop());
  }

  async function runBreak(method) {
    stop();
    busy = true;
    safe(onStart);
    try {
      return sdk() ? await sdk()[method]() : false;
    } catch (e) {
      console.warn(e);
      return false;
    } finally {
      busy = false;
      safe(onEnd);
    }
  }

  window.Poki = {
    get busy() { return busy; },
    get playing() { return playing; },

    onBreak(startFn, endFn) { onStart = startFn; onEnd = endFn; },

    // Always resolves, so a blocked or slow SDK never stops the game loading.
    init(timeoutMs = 5000) {
      if (!initPromise) {
        initPromise = new Promise((resolve) => {
          if (!sdk()) return resolve();
          const timer = setTimeout(resolve, timeoutMs);
          const done = () => { clearTimeout(timer); resolve(); };
          try { sdk().init().then(done, done); } catch (e) { done(); }
        });
      }
      return initPromise;
    },

    loadingFinished() {
      if (loaded) return;
      loaded = true;
      safe(() => sdk() && sdk().gameLoadingFinished());
    },

    start,
    stop,

    // true: carry on into gameplay. false: a break is already running, so ignore this request.
    async commercialBreak() {
      if (busy) return false;
      await runBreak('commercialBreak');
      return true;
    },

    // true only when the player earned the reward.
    async rewardedBreak() {
      if (busy) return false;
      return (await runBreak('rewardedBreak')) === true;
    },

    openLink(url) {
      safe(() => sdk() && sdk().openExternalLink(url));
    }
  };
})();
