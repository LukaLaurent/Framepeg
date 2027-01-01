window.BRAWL = (() => {
  const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const short = { 'grapple-hammer': 'Hammer', 'rocket-lance': 'Lance' };
  const list = (kind, names) => names.map(name => ({ name: short[plain(name)] || name, id: plain(name), img: `assets/brawlhalla/${kind}/${plain(name)}.png` }));
  const weapons = list('weapons', ['Grapple Hammer', 'Sword', 'Blasters', 'Rocket Lance', 'Spear', 'Katars', 'Axe', 'Bow', 'Gauntlets', 'Scythe', 'Cannon', 'Orb', 'Greatsword', 'Battle Boots', 'Chakram', 'Unarmed']);
  const legends = list('legends', ['Ada', 'Arcadia', 'Artemis', 'Asuri', 'Aurus', 'Azoth', 'Barraza', 'Bödvar', 'Brynn', 'Caspian', 'Cassidy', 'Cross', 'Diana', 'Dusk', 'Ember', 'Ezio', 'Fait', 'Gnash', 'Hattori', 'Imugi', 'Isaiah', 'Jaeyun', 'Jhala', 'Jiro', 'Kaya', 'Koji', 'Kor', 'Lin Fei', 'Loki', 'Lucien', 'Magyar', 'Mako', 'Mirage', 'Mordex', 'Morgwyn', 'Munin', 'Queen Nai', 'Nix', 'Onyx', 'Orion', 'Petra', 'Priya', 'Qinghua & Baobao', 'Ragnir', 'Ransom', 'Rayman', 'Red Raptor', 'Reno', 'Sir Roland', 'Rupture', 'Scarlet', 'Sentinel', 'Seven', 'Sidra', 'Teros', 'Tezca', 'Thatch', 'Thea', 'Thor', 'Ulgrim', 'Val', 'Vector', 'Lady Vera', 'Vivi', 'Volkov', 'Lord Vraxx', 'Wu Shang', 'Xull', 'Yumiko', 'Zariel', 'King Zuva']);
  const arms = { ada: 'blasters spear', arcadia: 'spear greatsword', artemis: 'rocket-lance scythe', asuri: 'katars sword', aurus: 'chakram spear', azoth: 'bow axe', barraza: 'axe blasters', bodvar: 'grapple-hammer sword', brynn: 'axe spear', caspian: 'gauntlets katars', cassidy: 'blasters grapple-hammer', cross: 'blasters gauntlets', diana: 'bow blasters', dusk: 'spear orb', ember: 'bow katars', ezio: 'sword orb', fait: 'scythe orb', gnash: 'grapple-hammer spear', hattori: 'sword spear', imugi: 'axe greatsword', isaiah: 'cannon blasters', jaeyun: 'sword greatsword', jhala: 'axe sword', jiro: 'sword scythe', kaya: 'spear bow', koji: 'bow sword', kor: 'gauntlets grapple-hammer', 'lin-fei': 'katars cannon', loki: 'katars scythe', lucien: 'katars blasters', magyar: 'grapple-hammer greatsword', mako: 'katars greatsword', mirage: 'scythe spear', mordex: 'scythe gauntlets', morgwyn: 'greatsword gauntlets', munin: 'bow scythe', 'queen-nai': 'spear katars', nix: 'scythe blasters', onyx: 'gauntlets cannon', orion: 'rocket-lance spear', petra: 'gauntlets orb', priya: 'chakram sword', 'qinghua-baobao': 'orb cannon', ragnir: 'katars axe', ransom: 'chakram bow', rayman: 'gauntlets axe', 'red-raptor': 'battle-boots orb', reno: 'blasters orb', 'sir-roland': 'rocket-lance sword', rupture: 'katars rocket-lance', scarlet: 'grapple-hammer rocket-lance', sentinel: 'grapple-hammer katars', seven: 'spear cannon', sidra: 'cannon sword', teros: 'axe grapple-hammer', tezca: 'battle-boots gauntlets', thatch: 'sword blasters', thea: 'battle-boots rocket-lance', thor: 'grapple-hammer orb', ulgrim: 'axe rocket-lance', val: 'gauntlets sword', vector: 'rocket-lance bow', 'lady-vera': 'chakram scythe', vivi: 'battle-boots blasters', volkov: 'axe scythe', 'lord-vraxx': 'rocket-lance blasters', 'wu-shang': 'gauntlets spear', xull: 'cannon axe', yumiko: 'bow grapple-hammer', zariel: 'gauntlets bow', 'king-zuva': 'grapple-hammer battle-boots' };
  for (const x of legends) x.weapons = (arms[x.id] || '').split(' ').filter(Boolean);
  const gold = new Set(weapons.map(x => x.id));
  const groups = [['weapons', weapons], ['legends', legends]], all = [...weapons, ...legends];
  const keys = new Map(), known = new Map();
  for (const x of all) for (const k of [x.id, plain(x.name)]) keys.set(k, x);
  const key = tag => { if (!known.has(tag)) known.set(tag, plain(tag)); return known.get(tag); };
  const item = tag => keys.get(key(tag));
  const is = (tag, x) => item(tag) === x;
  const moves = ['NLight', 'SLight', 'DLight', 'NAir', 'SAir', 'DAir', 'Recovery', 'Ground Pound', 'NSig', 'SSig', 'DSig'], before = ['GC', 'Jump into'];
  const used = (c, i) => c.players && c.players[i] ? c.players[i].weapons : [];
  const tagged = (c, legend) => [...new Set(c.tags.map(item))].filter(x => x && !x.weapons === !legend);
  const sides = c => {
    const own = tagged(c, true), arm = tagged(c, false).map(x => [x.id]);
    if (!own.length && used(c, 0).length && used(c, 1).length) return [used(c, 0), used(c, 1)];
    const all = [...own.map(x => x.id), ...arm];
    return all.length === 1 ? [all[0], all[0]] : all;
  };
  const facts = new WeakMap();
  const fact = c => {
    if (!facts.has(c)) facts.set(c, { sides: sides(c), holds: new Set([...tagged(c, false).map(x => x.id), ...used(c, 0), ...used(c, 1)]) });
    return facts.get(c);
  };
  const plays = (x, side) => {
    if (typeof side === 'string') return side === x.id;
    const list = side.filter(w => w !== 'unarmed');
    return list.length > 0 && list.every(w => x.weapons.includes(w));
  };
  const fits = (c, picks) => {
    if (!picks.length) return true;
    if (!picks[0].weapons) return picks.every(x => fact(c).holds.has(x.id));
    const s = fact(c).sides, [a, b] = picks;
    if (!b) return s.some(y => plays(a, y));
    return s.length === 2 && (plays(a, s[0]) && plays(b, s[1]) || plays(a, s[1]) && plays(b, s[0]));
  };
  const duo = c => {
    const list = used(c, 0).length && used(c, 1).length ? [used(c, 0)[0], used(c, 1)[0]] : tagged(c, false).map(x => x.id);
    const two = list.length === 1 && !tagged(c, true).length ? [list[0], list[0]] : list;
    return two.length === 2 && two.every(x => gold.has(x)) ? two : null;
  };
  const combo = c => c.tags.some(x => key(x) === 'brawlhalla') && c.tags.some(x => ['team-combo', 'team-combos'].includes(key(x)));
  return {
    groups, fits, duo,
    combo,
    link: (c, tags) => combo(c) ? ['#/brawlhalla', ...tags.map(item).filter(Boolean).map(x => x.id)].join('/') : `#/tag/${tags.map(encodeURIComponent).join('/')}`,
    done: c => [0, 1].every(i => used(c, i).length && c.marks.some(m => m.player === i + 1)),
    art: c => `<div class="pic art">${duo(c).map(x => `<span><img src="assets/brawlhalla/goldforged/${x}.${x === 'unarmed' ? 'svg' : 'png'}" alt="" loading="lazy" decoding="async" data-w="${x}"></span>`).join('')}</div>`,
    weapons, moves, before,
    weapon: id => weapons.find(x => x.id === id),
    find: id => all.find(x => x.id === id),
    match: (tags, x) => tags.some(y => is(y, x)),
    tag: (tags, x) => tags.findIndex(y => is(y, x)),
    icons: tile => groups.map(([kind, items]) => `<section class="icons"><h2>${UI.t(kind)}</h2><div class="icongrid">${items.map(tile).join('')}</div></section>`).join(''),
    face: x => `<img src="${x.img}" alt="" width="64" height="64" loading="lazy"><span>${UI.esc(x.name)}</span>`
  };
})();
