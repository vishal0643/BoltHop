/* Bolt Hop - global config: name, prices, stage themes. */
(function (g) {
  const BH = g.BH = g.BH || {};
    BH.CONFIG = {
    name: 'Bolt Hop',
    version: '2.1',
    platform: 'web',
    economy: { baseCoins: 10, coinsPerStar: 5, coinPickup: 1, powerPerCore: 1, powerThreeStar: 2, hintPower: 1 },
    season: { id: 'xmas', from: [11, 1], to: [0, 6] },   // [month(0-11), day]  Dec 1 -> Jan 6
    // one entry per stage (25 levels each, 20 stages = 500 levels)
    worlds: [
      { name: 'Sunny Meadow',  sky: ['#4fb2f7', '#8fd6ff', '#e6f7ff'], accent: '#44c957', theme: 'meadow',  robot: 'sprout' },
      { name: 'Crystal Cliffs', sky: ['#6a7cf0', '#a9b7ff', '#e9edff'], accent: '#35c8f0', theme: 'crystal', robot: 'blaze' },
      { name: 'Spike Valley',  sky: ['#ff8a4c', '#ffc27a', '#fff0d2'], accent: '#ff6a3d', theme: 'lava',    robot: 'sparky' },
      { name: 'Portal Peaks',  sky: ['#9a4fe0', '#d08cff', '#f6e5ff'], accent: '#ff5fd0', theme: 'neon',    robot: 'mew' },
      { name: 'Storm Reach',   sky: ['#3f5fa8', '#7d93c9', '#cfd8ee'], accent: '#ffd23d', theme: 'storm',   robot: 'astro' },
      { name: 'Echo Summit',   sky: ['#f7a63a', '#ffd27a', '#fff4d6'], accent: '#ffc83d', theme: 'gold',    robot: 'copper' },
      { name: 'Frost Fields', sky: ['#6fb7e8', '#b5defa', '#eef9ff'], accent: '#5ad2ff', theme: 'ocean', robot: 'bolt' },
      { name: 'Mushroom Grove', sky: ['#5cc27a', '#9be0a8', '#effff0'], accent: '#ff7a8a', theme: 'meadow', robot: 'bolt' },
      { name: 'Candy Canyon', sky: ['#ff8fc2', '#ffc0dd', '#fff0f7'], accent: '#ff5fa8', theme: 'candy', robot: 'bolt' },
      { name: 'Clockwork Yard', sky: ['#c99a5b', '#e6c690', '#fff3dc'], accent: '#ffb347', theme: 'sand', robot: 'bolt' },
      { name: 'Neon Harbor', sky: ['#2f6fd0', '#69a3f2', '#d8e8ff'], accent: '#35e0c6', theme: 'ocean', robot: 'bolt' },
      { name: 'Sky Bridge', sky: ['#59b8ff', '#a4dcff', '#eaf8ff'], accent: '#ffd23d', theme: 'crystal', robot: 'bolt' },
      { name: 'Ember Forge', sky: ['#e0603a', '#ff9a6a', '#ffe3d2'], accent: '#ffb020', theme: 'lava', robot: 'bolt' },
      { name: 'Moon Garden', sky: ['#5a4fc0', '#8f86e8', '#e4e0ff'], accent: '#c9a6ff', theme: 'neon', robot: 'bolt' },
      { name: 'Pirate Cove', sky: ['#2fa5b8', '#76d4dc', '#e0fafc'], accent: '#ffc83d', theme: 'sand', robot: 'bolt' },
      { name: 'Toy Factory', sky: ['#f08a2e', '#ffc16b', '#fff1d6'], accent: '#4db6e5', theme: 'candy', robot: 'bolt' },
      { name: 'Crystal Cavern', sky: ['#4a5fd8', '#8aa0ff', '#e8ecff'], accent: '#41e0ff', theme: 'crystal', robot: 'bolt' },
      { name: 'Thunder Plateau', sky: ['#4a5c8a', '#8496c0', '#d8def0'], accent: '#ffe14d', theme: 'storm', robot: 'bolt' },
      { name: 'Starlight Peak', sky: ['#3a3a9a', '#7474d0', '#e2e2ff'], accent: '#ffd86b', theme: 'neon', robot: 'bolt' },
      { name: 'Final Summit', sky: ['#e8a63a', '#ffd27a', '#fff4d6'], accent: '#ff6a3d', theme: 'gold', robot: 'bolt' },
    ],
    stageSize: 25,
  };
})(typeof window !== 'undefined' ? window : globalThis);

(window.BH).worldOf = (w) => BH.CONFIG.worlds[((w % BH.CONFIG.worlds.length) + BH.CONFIG.worlds.length) % BH.CONFIG.worlds.length];
