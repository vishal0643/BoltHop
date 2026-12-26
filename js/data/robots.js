/* Robot roster (25 robots + 1 seasonal). spec drives the procedural 3D model (js/game/scene.js); img = small portrait used on cards.
   unlock: free | stage:n (boss at the end of stage n) | price {coins|power} | season */
(function (g) {
  const BH = g.BH = g.BH || {};
  const R = (id, name, spec, o) => Object.assign({ id, name, img: (g.__RIMG && g.__RIMG[id]) || 'img/robots/' + id + '.png', spec: Object.assign({ body: 0xf3f8ff, trim: 0x4aa8ff, visor: 0x16264a, eye: 0x59f3ff, tread: 'tread', hat: 'antenna' }, spec) }, o);
  const list = [
    R('bolt', 'Bolt', { ball: 0x3aa0ff }, { free: true, tag: 'start' }),
    R('sprout', 'Sprout', { body: 0xa8ee6a, trim: 0x3fae4c, eye: 0xfff27a, tread: 'wheel', hat: 'sprout' }, { stage: 1 }),
    R('blaze', 'Blaze', { body: 0xff4a4a, trim: 0xb3121f, eye: 0xffe14a, ball: 0xff4a4a }, { stage: 2 }),
    R('sparky', 'Sparky', { body: 0xffd93d, trim: 0xa86a2a, eye: 0xffffff, tread: 'wheel', hat: 'star' }, { stage: 3 }),
    R('mew', 'Mew', { body: 0xb06bff, trim: 0x7a3fd0, eye: 0x59f3ff, tread: 'wheel', hat: 'cat' }, { stage: 4 }),
    R('astro', 'Astro', { body: 0xffffff, trim: 0xff9a2e, eye: 0x59f3ff, tread: 'hover', hat: 'headphones' }, { stage: 5 }),
    R('copper', 'Copper', { body: 0xf3f8ff, trim: 0x2f6bff, eye: 0x59f3ff, hat: 'police' }, { stage: 6 }),
    R('builder', 'Builder', { body: 0xffffff, trim: 0xff9a2e, eye: 0x59f3ff, hat: 'hardhat' }, { price: { coins: 300 } }),
    R('panda', 'Panda', { body: 0xffffff, trim: 0x2b2b3a, visor: 0x2b2b3a, eye: 0x59f3ff, hat: 'ears' }, { price: { coins: 400 } }),
    R('chef', 'Chef', { body: 0xffffff, trim: 0xffffff, eye: 0x59f3ff, tread: 'wheel', hat: 'chef', scarf: 0xe8333f, extra: 'spatula' }, { price: { coins: 500 } }),
    R('knight', 'Knight', { body: 0xc4cddc, trim: 0x8a96ad, eye: 0x59f3ff, hat: 'knight', extra: 'shield' }, { price: { coins: 600 }, ads: 10 }),
    R('wizard', 'Wizard', { body: 0xe8e0ff, trim: 0x6a3fd0, eye: 0x59f3ff, hat: 'wizard', extra: 'staff' }, { price: { coins: 600 }, ads: 10 }),
    R('ninja', 'Ninja', { body: 0x2e2e3a, trim: 0x1c1c26, visor: 0x0e0e16, eye: 0xffd23d, hat: 'band' }, { price: { coins: 600 }, ads: 10 }),
    R('angel', 'Angel', { body: 0xffffff, trim: 0xffd23d, eye: 0x59f3ff, tread: 'hover', hat: 'halo', extra: 'wings' }, { price: { coins: 600 }, ads: 10 }),
    R('imp', 'Imp', { body: 0xe8333f, trim: 0xb3121f, eye: 0x59f3ff, hat: 'imp', extra: 'tail' }, { price: { coins: 600 }, ads: 10 }),
    R('alien', 'Alien', { body: 0x6fe040, trim: 0x2fae20, eye: 0x59f3ff, tread: 'hover', hat: 'antennae' }, { price: { coins: 600 }, ads: 10 }),
    R('rodeo', 'Rodeo', { body: 0xf3e2c8, trim: 0x9a5a2a, eye: 0x59f3ff, hat: 'cowboy', scarf: 0xd9452a }, { price: { coins: 600 }, ads: 10 }),
    R('frosty', 'Frosty', { body: 0xe8f6ff, trim: 0x3a9bff, eye: 0x59f3ff, tread: 'wheel', hat: 'beanie', scarf: 0x3a9bff }, { price: { coins: 600 }, ads: 10 }),
    R('king', 'King', { body: 0xffffff, trim: 0xff9a2e, eye: 0x59f3ff, tread: 'wheel', hat: 'crown', extra: 'cape', scarf: 0xffcf3f }, { price: { coins: 1200 }, ads: 20 }),
    R('mummy', 'Mummy', { body: 0xe3d2a2, trim: 0xb89a62, visor: 0x2a2418, eye: 0x59f3ff, hat: 'wraps' }, { price: { coins: 1200 }, ads: 20 }),
    R('boo', 'Boo', { body: 0xf4f9ff, trim: 0xcfe0f5, eye: 0x59f3ff, tread: 'none', hat: 'ghosthat', extra: 'ghost' }, { price: { coins: 1200 }, ads: 20 }),
    R('pirate', 'Pirate', { body: 0xf3f8ff, trim: 0xb3341f, eye: 0x59f3ff, hat: 'pirate', scarf: 0xb3341f }, { price: { coins: 1200 }, ads: 20 }),
    R('cyber', 'Cyber', { body: 0x3a2a7a, trim: 0x9a4dff, visor: 0x0a0818, eye: 0x59f3ff, tread: 'hover', hat: 'headset' }, { price: { coins: 1200 }, ads: 20 }),
    R('bunny', 'Bunny', { body: 0xffffff, trim: 0xff8fc4, eye: 0x59f3ff, tread: 'wheel', hat: 'bunny' }, { price: { coins: 1200 }, ads: 20 }),
    R('crystal', 'Crystal', { body: 0xbfeaff, trim: 0x3aa0ff, eye: 0xffffff, tread: 'hover', hat: 'ice' }, { price: { coins: 1200 }, ads: 20 }),
    R('jingle', 'Jingle', { body: 0xff5a64, trim: 0xffffff, eye: 0xffffff, tread: 'wheel', hat: 'santa', scarf: 0x2fb44f }, { price: { power: 8 }, season: 'xmas', img: '' }),
  ];
  const byId = {}; list.forEach((r) => (byId[r.id] = r));
  BH.robots = { list, byId, get: (id) => byId[id] || byId.bolt };
})(typeof window !== 'undefined' ? window : globalThis);
