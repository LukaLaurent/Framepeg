window.BRAWL = (() => {
  const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const short = { 'grapple-hammer': 'Hammer', 'rocket-lance': 'Lance' };
  const list = (kind, names) => names.map(name => ({ name: short[plain(name)] || name, id: plain(name), img: `assets/brawlhalla/${kind}/${plain(name)}.png` }));
  const weapons = list('weapons', ['Grapple Hammer', 'Sword', 'Blasters', 'Rocket Lance', 'Spear', 'Katars', 'Axe', 'Bow', 'Gauntlets', 'Scythe', 'Cannon', 'Orb', 'Greatsword', 'Battle Boots', 'Chakram', 'Unarmed']);
  const legends = list('legends', ['Ada', 'Arcadia', 'Artemis', 'Asuri', 'Aurus', 'Azoth', 'Barraza', 'Bödvar', 'Brynn', 'Caspian', 'Cassidy', 'Cross', 'Diana', 'Dusk', 'Ember', 'Ezio', 'Fait', 'Gnash', 'Hattori', 'Imugi', 'Isaiah', 'Jaeyun', 'Jhala', 'Jiro', 'Kaya', 'Koji', 'Kor', 'Lin Fei', 'Loki', 'Lucien', 'Magyar', 'Mako', 'Mirage', 'Mordex', 'Morgwyn', 'Munin', 'Queen Nai', 'Nix', 'Onyx', 'Orion', 'Petra', 'Priya', 'Qinghua & Baobao', 'Ragnir', 'Ransom', 'Rayman', 'Red Raptor', 'Reno', 'Sir Roland', 'Rupture', 'Scarlet', 'Sentinel', 'Seven', 'Sidra', 'Teros', 'Tezca', 'Thatch', 'Thea', 'Thor', 'Ulgrim', 'Val', 'Vector', 'Lady Vera', 'Vivi', 'Volkov', 'Lord Vraxx', 'Wu Shang', 'Xull', 'Yumiko', 'Zariel', 'King Zuva']);
  const groups = [['weapons', weapons], ['legends', legends]], all = [...weapons, ...legends];
  const is = (tag, x) => plain(tag) === x.id || plain(tag) === plain(x.name);
  const moves = ['NLight', 'SLight', 'DLight', 'NAir', 'SAir', 'DAir', 'Recovery', 'Ground Pound', 'NSig', 'SSig', 'DSig'], before = ['GC', 'Jump into'];
  return {
    weapons, moves, before,
    weapon: id => weapons.find(x => x.id === id),
    find: id => all.find(x => x.id === id),
    match: (tags, x) => tags.some(y => is(y, x)),
    tag: (tags, x) => tags.findIndex(y => is(y, x)),
    icons: tile => groups.map(([kind, items]) => `<section class="icons"><h2>${UI.t(kind)}</h2><div class="icongrid">${items.map(tile).join('')}</div></section>`).join(''),
    face: x => `<img src="${x.img}" alt="" width="64" height="64" loading="lazy"><span>${UI.esc(x.name)}</span>`
  };
})();
