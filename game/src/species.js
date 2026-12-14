// The cove's fish and the tackle shop's shelves.
// weight: [minKg, maxKg]; value is coins per kilogram, rounded up with a floor.
// strength: how hard it fights on the reel (0..1). depth: where it likes to
// bite — 0 near the dock shallows, 1 out in the deep channel.

export const SPECIES = [
  { id: 'minnow',    name: 'Silver Minnow',  icon: '🐟', rarity: 'common',    weight: [0.05, 0.3],  perKg: 30,  strength: 0.08, depth: 0.1,  body: '#b8c9d9', fin: '#7e97ad', flavor: 'Barely a mouthful, but it counts.' },
  { id: 'bluegill',  name: 'Bluegill',       icon: '🐠', rarity: 'common',    weight: [0.2, 0.8],   perKg: 34,  strength: 0.18, depth: 0.25, body: '#5b8fc4', fin: '#f0a83c', flavor: 'A sunny little fighter from the reeds.' },
  { id: 'perch',     name: 'Striped Perch',  icon: '🐟', rarity: 'common',    weight: [0.3, 1.2],   perKg: 38,  strength: 0.26, depth: 0.4,  body: '#8fae5a', fin: '#4a6b34', stripes: true, flavor: 'Stripes like dock shadows at noon.' },
  { id: 'trout',     name: 'Rainbow Trout',  icon: '🐟', rarity: 'uncommon',  weight: [0.6, 2.2],   perKg: 52,  strength: 0.42, depth: 0.55, body: '#c48a9e', fin: '#7a9e8a', spots: true, flavor: 'It wears the whole sunset on its flank.' },
  { id: 'bass',      name: 'Largemouth Bass',icon: '🐟', rarity: 'uncommon',  weight: [0.8, 3.4],   perKg: 48,  strength: 0.55, depth: 0.5,  body: '#5a7d46', fin: '#38512c', flavor: 'The dock regulars swear by this one.' },
  { id: 'catfish',   name: 'Whisker Catfish',icon: '🐡', rarity: 'uncommon',  weight: [1.2, 4.5],   perKg: 44,  strength: 0.6,  depth: 0.7,  body: '#6b7a8f', fin: '#46536b', whiskers: true, flavor: 'Old whiskers, older grudges.' },
  { id: 'pike',      name: 'Northern Pike',  icon: '🐟', rarity: 'rare',      weight: [1.5, 5.5],   perKg: 66,  strength: 0.72, depth: 0.75, body: '#7d9b6a', fin: '#c2543a', long: true, spots: true, flavor: 'A green torpedo with opinions.' },
  { id: 'koi',       name: 'Moon Koi',       icon: '🎏', rarity: 'rare',      weight: [0.9, 2.8],   perKg: 95,  strength: 0.5,  depth: 0.35, body: '#f2e8d8', fin: '#e0643a', patches: true, flavor: 'The shrine keeper pays well for these.' },
  { id: 'sturgeon',  name: 'Lantern Sturgeon',icon: '🦈', rarity: 'epic',     weight: [4, 11],      perKg: 78,  strength: 0.88, depth: 0.92, body: '#8a7a5c', fin: '#5c4f38', long: true, flavor: 'It glows faintly where the lanterns reflect.' },
  { id: 'golden',    name: 'Golden Carp',    icon: '✨', rarity: 'legendary', weight: [1.8, 4.2],   perKg: 190, strength: 0.8,  depth: 0.65, body: '#f5c542', fin: '#e08a1e', flavor: 'One glimpse a season, if the cove likes you.' },
];

export const RARITY_WEIGHT = { common: 46, uncommon: 26, rare: 11, epic: 3.2, legendary: 1.1 };

/** Pick a species for a bite at `depth` (0..1), nudged by lure luck. */
export function rollSpecies(rng, depth, luck) {
  let total = 0;
  const scored = SPECIES.map((sp) => {
    const depthFit = 1.25 - Math.abs(sp.depth - depth) * 1.5;
    const rarityBoost = sp.rarity === 'common' ? 1 : 1 + luck * (sp.rarity === 'legendary' ? 2.4 : 1.1);
    const w = Math.max(0.15, RARITY_WEIGHT[sp.rarity] * depthFit * rarityBoost);
    total += w;
    return { sp, w };
  });
  let roll = rng.next() * total;
  for (const { sp, w } of scored) {
    roll -= w;
    if (roll <= 0) return sp;
  }
  return SPECIES[0];
}

export function rollCatch(rng, sp) {
  // Skew toward the small end; the odd whopper keeps the log exciting.
  const t = Math.pow(rng.next(), 1.6);
  const kg = sp.weight[0] + t * (sp.weight[1] - sp.weight[0]);
  const value = Math.max(4, Math.round(kg * sp.perKg));
  return { species: sp, kg: Math.round(kg * 100) / 100, value };
}

// Tackle shop: three ladders. Each tier replaces the one before it.
export const SHOP = [
  { id: 'rod1', kind: 'rod',  icon: '🎋', name: 'Bamboo Rod',     price: 0,   blurb: 'Trusty, bendy, beloved.',            power: 1.0,  reel: 1.0 },
  { id: 'rod2', kind: 'rod',  icon: '🪵', name: 'Cedar Rod',      price: 90,  blurb: 'Casts farther, reels 25% faster.',   power: 1.18, reel: 1.25 },
  { id: 'rod3', kind: 'rod',  icon: '🌙', name: 'Moonwood Rod',   price: 240, blurb: 'The deep channel is yours. +60% reel.', power: 1.38, reel: 1.6 },
  { id: 'bait1', kind: 'bait', icon: '🪱', name: 'Worm Bait',     price: 0,   blurb: 'Honest worms, honest fish.',          luck: 0 },
  { id: 'bait2', kind: 'bait', icon: '🦐', name: 'Shrimp Bait',   price: 70,  blurb: 'Rarer fish come sniffing.',           luck: 0.55 },
  { id: 'bait3', kind: 'bait', icon: '✨', name: 'Lantern Lure',  price: 200, blurb: 'It glows. They cannot resist.',       luck: 1.25 },
  { id: 'line1', kind: 'line', icon: '🧵', name: 'Cotton Line',   price: 0,   blurb: 'Snaps if you bully it.',              tension: 1.0 },
  { id: 'line2', kind: 'line', icon: '🪢', name: 'Braided Line',  price: 80,  blurb: 'Forgives a heavy hand (+45%).',       tension: 1.45 },
  { id: 'line3', kind: 'line', icon: '⛓️', name: 'Silksteel Line', price: 210, blurb: 'Nearly unbreakable (+95%).',         tension: 1.95 },
];

export const gearById = (id) => SHOP.find((g) => g.id === id);
export const nextUpgrade = (kind, ownedId) => {
  const ladder = SHOP.filter((g) => g.kind === kind);
  const at = ladder.findIndex((g) => g.id === ownedId);
  return ladder[at + 1] ?? null;
};
