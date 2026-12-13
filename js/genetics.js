// POTTERY & POLLEN — 30+ Parameter Procedural Plant Genetics, Archetypes, Care & Serums

export const LEAF_TYPES = ['round', 'pointed', 'fern', 'succulent', 'heart', 'needle', 'crystal', 'ribbon'];
export const BLOOM_TYPES = ['none', 'bud', 'daisy', 'tulip', 'lotus', 'mushroom', 'lantern', 'eye', 'crystal_star', 'halo_orb', 'flytrap'];
export const POT_SHAPES = ['terracotta', 'bowl', 'tall_vase', 'chalice', 'hex_crystal', 'floating_stone'];
export const ORBITER_TYPES = ['none', 'pollen', 'fireflies', 'spores', 'mini_moons', 'halo_rings'];
export const SILHOUETTES = ['upright', 'vine', 'cactus'];

// Distinct gameplay archetypes (not just rarities!)
export const PLANT_TYPES = {
    herb:       { label: 'HERB',       color: '#82bf75', bonus: 'BALANCED CARE' },
    succulent:  { label: 'SUCCULENT',  color: '#6ec4a8', bonus: 'DROUGHT PROOF / HATES OVERWATER' },
    carnivore:  { label: 'CARNIVORE',  color: '#e86a6a', bonus: 'EATS FLIES! HIGH VALUE' },
    nectar:     { label: 'NECTAR',     color: '#ffd66b', bonus: 'ADJ: ATTRACTS FLIES FOR CARNIVORES' },
    mycelium:   { label: 'MYCELIUM',   color: '#c98aff', bonus: 'ADJ: +60% GROWTH TO NEIGHBORS' },
    pollinator: { label: 'POLLINATOR', color: '#78d4e8', bonus: 'ADJ: AUTO-POLLINATES EMPTY SLOTS' }
};

export const TIERS = [
    { minGen: 0,  name: 'Mundane',   color: '#a8c295' },
    { minGen: 2,  name: 'Botanical', color: '#78d4a2' },
    { minGen: 4,  name: 'Whimsical', color: '#6ec4e8' },
    { minGen: 6,  name: 'Arcane',    color: '#c98aff' },
    { minGen: 8,  name: 'Surreal',   color: '#ff94b2' },
    { minGen: 10, name: 'Cosmic',    color: '#ffd66b' }
];

// Apothecary Storefront Items (Care, Serums, Catalysts)
export const SERUMS = [
    { id: 'bug_food',        name: 'DRIED FLIES',   short: 'FLIES',   price: 10, color: '#e88b6a', kind: 'feed',    desc: 'FEEDS CARNIVOROUS PLANTS' },
    { id: 'growth_serum',    name: 'GROWTH SERUM',  short: 'GROWTH',  price: 18, color: '#78d4a2', kind: 'instant', desc: 'INSTANT FULL BLOOM' },
    { id: 'wild_spores',     name: 'WILD SPORES',   short: 'SPORES',  price: 24, color: '#a8e09b', kind: 'cross',   desc: 'CARNIVORE / MYCELIUM / NECTAR' },
    { id: 'fey_pollen',      name: 'FEY POLLEN',    short: 'FEY',     price: 30, color: '#6ec4e8', kind: 'cross',   desc: 'GLOW, LANTERNS & POLLINATORS' },
    { id: 'ocular_dew',      name: 'OCULAR DEW',    short: 'OCULAR',  price: 44, color: '#ff94b2', kind: 'cross',   desc: 'BLINKING EYES & PULSE' },
    { id: 'astral_elixir',   name: 'ASTRAL ELIXIR', short: 'ASTRAL',  price: 58, color: '#c98aff', kind: 'cross',   desc: 'ANTI-GRAVITY, MOONS & HALOS' },
    { id: 'prismatic_tonic', name: 'PRISM TONIC',   short: 'PRISM',   price: 48, color: '#ffd66b', kind: 'cross',   desc: 'CHROMATIC SHIFT & VARIEG' },
    { id: 'relic_clay',      name: 'RELIC GLAZE',   short: 'CLAY',    price: 36, color: '#e6a86a', kind: 'cross',   desc: 'CHALICE, CRYSTAL & FLOAT POT' }
];

let nextPlantId = 1;

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function lerp(a, b, t) { return a + (b - a) * t; }
function rand(lo, hi) { return lo + Math.random() * (hi - lo); }
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

export function getTier(gen) {
    let best = TIERS[0];
    for (const t of TIERS) if (gen >= t.minGen) best = t;
    return best;
}

export function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
        a |= 0; a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

export function generatePlantNames(dna) {
    const weird = getWeirdnessScore(dna);
    const adjMundane = ['Common', 'Garden', 'Window', 'Potted', 'Humble', 'Sweet', 'Meadow', 'Cottage'];
    const adjBotan   = ['Velvet', 'Spiral', 'Gilded', 'Spotted', 'Weeping', 'Crimson', 'Silver', 'Twisted'];
    const adjWhim    = ['Glowing', 'Whispering', 'Dewdrop', 'Moonlit', 'Bouncing', 'Lantern', 'Fungal', 'Singing'];
    const adjArcane  = ['Floating', 'Prismatic', 'Staring', 'Runic', 'Crystal', 'Phantom', 'Aether', 'Blinking'];
    const adjCosmic  = ['Eldritch', 'Astral', 'Nebula', 'Infinite', 'Celestial', 'Voidborn', 'Fractal', 'Oracle'];
    const adjPool = weird < 18 ? adjMundane : (weird < 38 ? adjBotan : (weird < 62 ? adjWhim : (weird < 90 ? adjArcane : adjCosmic)));

    const nounsByType = {
        carnivore:  ['Flytrap', 'Snapjaw', 'Sundew', 'Pitcher', 'Chomper'],
        mycelium:   ['Toadstool', 'Morel', 'Sporecap', 'Mycelia', 'Truffle'],
        nectar:     ['Honeybell', 'Nectarine', 'Sweetpod', 'Ambrosia'],
        pollinator: ['Dandelion', 'Breezecap', 'Driftseed', 'Zephyr'],
        succulent:  ['Jade', 'Aloe', 'Agave', 'Pebble', 'Cactus']
    };
    const nounsByBloom = {
        none:         ['Basil', 'Fern', 'Ivy', 'Sprout', 'Moss'],
        bud:          ['Clover', 'Mint', 'Thyme', 'Sage', 'Bramble'],
        daisy:        ['Daisy', 'Chamomile', 'Aster', 'Sunleaf'],
        tulip:        ['Tulip', 'Bellcup', 'Crocus', 'Chalice'],
        lotus:        ['Lotus', 'Orchid', 'Waterlily', 'Blossom'],
        mushroom:     ['Toadstool', 'Morel', 'Sporecap', 'Mycelia'],
        lantern:      ['Lanternpod', 'Glowbell', 'Wispbulb', 'Emberfruit'],
        eye:          ['Gazer', 'Oculus', 'Peepbloom', 'Watcher'],
        crystal_star: ['Shardbloom', 'Prismthorn', 'Starfacet', 'Geode'],
        halo_orb:     ['Solaris', 'Orbitia', 'Halo-Root', 'Aurelia'],
        flytrap:      ['Flytrap', 'Snapjaw', 'Pitcher', 'Mawbloom']
    };

    const nounPool = (dna.plantType !== 'herb' && Math.random() < 0.65)
        ? (nounsByType[dna.plantType] || nounsByBloom.none)
        : (nounsByBloom[dna.bloomType] || nounsByBloom.none);
    const noun = pick(nounPool);
    const adj = pick(adjPool);
    const latPrefix = ['Flora', 'Herb', 'Myco', 'Drosera', 'Lumi', 'Chroma', 'Oculi', 'Astro', 'Aether'];
    const latSuffix = ['folia', 'spira', 'vorax', 'nectar', 'lux', 'mirabilis', 'cosmos', 'oculata'];
    const pIdx = clamp(Math.floor(weird / 15), 0, latPrefix.length - 1);
    return { common: `${adj} ${noun}`, latin: `${latPrefix[pIdx]} ${pick(latSuffix)}` };
}

export function getWeirdnessScore(dna) {
    let score = dna.gen * 6;
    if (dna.floatingGap > 0.04) score += 20;
    if (dna.bloomGlow > 0.25) score += 14;
    if (dna.chromaticShift > 0.12) score += 24;
    if (['eye', 'halo_orb', 'crystal_star'].includes(dna.bloomType)) score += 20;
    if (['mushroom', 'lantern', 'flytrap'].includes(dna.bloomType)) score += 12;
    if (dna.plantType === 'carnivore' || dna.plantType === 'pollinator') score += 10;
    if (dna.orbiter !== 'none') score += 14;
    if (dna.potShape === 'floating_stone' || dna.potShape === 'hex_crystal') score += 16;
    if (Math.abs(dna.branchTwist) > 0.55) score += 10;
    return Math.min(999, Math.round(score));
}

export function getPlantValue(plant) {
    if (plant.dead) return 2;
    const w = getWeirdnessScore(plant.dna);
    const maturity = plant.growth >= 0.99 ? 1.0 : 0.35;
    const typeMult = plant.dna.plantType === 'carnivore' ? 1.35 : (plant.dna.plantType === 'herb' ? 1.0 : 1.18);
    return Math.max(6, Math.round((10 + plant.gen * 8 + w * 0.65) * maturity * typeMult));
}

export function getGrowDuration(gen) {
    return Math.min(34, 14 + gen * 2.2);
}

export function createStarterPlants() {
    const mk = (slot, seed, name, latin, overrides) => ({
        id: nextPlantId++,
        slot,
        seed,
        gen: 0,
        name,
        latin,
        parents: null,
        growth: 1.0,
        growDuration: 14,
        hydration: 68,
        hunger: 80,
        health: 100,
        dead: false,
        pollenTimer: 0,
        dna: {
            gen: 0,
            plantType: 'herb',
            silhouette: 'upright',
            droughtResist: 0.45,  // 0.1 (thirsty) .. 1.0 (cactus)
            overwaterLimit: 92,   // > this starts root rot!
            branchDepth: 2, branchCount: 2, branchSpread: 0.44, branchTwist: 0.10,
            branchCurvature: 0.08, stemThickness: 0.13, stemHeight: 1.02,
            symmetry: 3, asymmetry: 0.10, floatingGap: 0.0,
            leafType: 'round', leafSize: 0.48, leafDensity: 0.68,
            leafHue: 118, leafSat: 50, leafLight: 42, variegation: 0.06,
            bloomType: 'bud', petalCount: 4, bloomSize: 0.28, bloomHue: 54,
            bloomGlow: 0.0, chromaticShift: 0.0, orbiter: 'none',
            swaySpeed: 1.2, swayAmp: 0.05, breathPulse: 0.0,
            potShape: 'terracotta', potHue: 18, potRimHue: 22,
            ...overrides
        }
    });

    return [
        mk(0, 1011, 'Common Basil', 'Flora herbacea', {
            plantType: 'herb', droughtResist: 0.42, overwaterLimit: 92
        }),
        mk(1, 2027, 'Honey Clover', 'Flora nectar', {
            plantType: 'nectar', silhouette: 'vine', droughtResist: 0.35, overwaterLimit: 95,
            branchCount: 3, branchSpread: 0.56, leafType: 'heart', leafHue: 132,
            bloomType: 'daisy', bloomHue: 48, bloomSize: 0.34, orbiter: 'pollen'
        }),
        mk(2, 3049, 'Stubby Jade', 'Crassula minima', {
            plantType: 'succulent', silhouette: 'cactus', droughtResist: 0.88, overwaterLimit: 78,
            branchDepth: 1, branchCount: 3, branchSpread: 0.72, branchTwist: 0.18,
            branchCurvature: 0.16, stemThickness: 0.20, stemHeight: 0.68, symmetry: 5,
            leafType: 'succulent', leafSize: 0.54, leafDensity: 0.80, leafHue: 152, leafSat: 36,
            leafLight: 46, bloomType: 'bud', potShape: 'bowl'
        }),
        mk(4, 4099, 'Bog Snapjaw', 'Drosera vorax', {
            plantType: 'carnivore', droughtResist: 0.28, overwaterLimit: 98,
            branchDepth: 2, branchCount: 2, branchSpread: 0.52, branchCurvature: 0.14,
            stemThickness: 0.14, stemHeight: 0.92, symmetry: 3,
            leafType: 'pointed', leafHue: 102, leafSat: 58, leafLight: 36,
            bloomType: 'flytrap', bloomSize: 0.44, bloomHue: 352, potShape: 'terracotta'
        })
    ];
}

export function crossPlants(pA, pB, serumId = null) {
    const a = pA.dna;
    const b = pB.dna;
    const gen = Math.max(pA.gen, pB.gen) + 1;
    const naturalWeird = clamp((gen - 1) / 11, 0.0, 1.1);
    const rareNaturalHit = () => Math.random() < (0.045 + naturalWeird * 0.10);

    const mixNum = (va, vb, lo, hi, scale = 0.18) => {
        const base = lerp(va, vb, rand(0.25, 0.75));
        const mut = (Math.random() < 0.32 + naturalWeird * 0.25) ? rand(-1, 1) * (hi - lo) * scale : 0;
        return clamp(base + mut, lo, hi);
    };
    const mixHue = (ha, hb, drift) => {
        let diff = ((hb - ha + 540) % 360) - 180;
        let h = ha + diff * rand(0.25, 0.75);
        if (Math.random() < 0.38) h += rand(-drift, drift);
        return ((h % 360) + 360) % 360;
    };

    let plantType = Math.random() < 0.5 ? a.plantType : b.plantType;
    let silhouette = Math.random() < 0.5 ? (a.silhouette || 'upright') : (b.silhouette || 'upright');
    if (Math.random() < 0.18) silhouette = pick(SILHOUETTES);
    let leafType = Math.random() < 0.5 ? a.leafType : b.leafType;
    let bloomType = Math.random() < 0.5 ? a.bloomType : b.bloomType;
    let potShape = Math.random() < 0.5 ? a.potShape : b.potShape;
    let orbiter = Math.random() < 0.5 ? a.orbiter : b.orbiter;

    if (Math.random() < 0.18) {
        leafType = pick(['round', 'pointed', 'fern', 'succulent', 'heart', 'needle']);
    }
    if (Math.random() < 0.20 && bloomType !== 'flytrap') {
        bloomType = pick(['bud', 'daisy', 'tulip', 'lotus']);
    }
    if (Math.random() < 0.14) potShape = pick(['terracotta', 'bowl', 'tall_vase']);

    let droughtResist = mixNum(a.droughtResist ?? 0.45, b.droughtResist ?? 0.45, 0.15, 0.95, 0.22);
    let overwaterLimit = Math.round(mixNum(a.overwaterLimit ?? 90, b.overwaterLimit ?? 90, 74, 99, 0.20));

    const dna = {
        gen,
        plantType,
        silhouette,
        droughtResist,
        overwaterLimit,
        branchDepth: Math.round(mixNum(a.branchDepth, b.branchDepth, 1, gen >= 4 ? 4 : 3, 0.3)),
        branchCount: Math.round(mixNum(a.branchCount, b.branchCount, 2, gen >= 5 ? 5 : 4, 0.3)),
        branchSpread: mixNum(a.branchSpread, b.branchSpread, 0.26, 1.15, 0.22),
        branchTwist: mixNum(a.branchTwist, b.branchTwist, -1.4 * (0.3 + naturalWeird), 1.4 * (0.3 + naturalWeird), 0.30),
        branchCurvature: mixNum(a.branchCurvature, b.branchCurvature, -0.8, 0.9, 0.26),
        stemThickness: mixNum(a.stemThickness, b.stemThickness, 0.07, 0.26, 0.22),
        stemHeight: mixNum(a.stemHeight, b.stemHeight, 0.58, 1.50, 0.22),
        symmetry: Math.round(mixNum(a.symmetry, b.symmetry, 2, gen >= 4 ? 7 : 5, 0.32)),
        asymmetry: mixNum(a.asymmetry, b.asymmetry, 0.04, 0.25 + naturalWeird * 0.45, 0.24),
        floatingGap: mixNum(a.floatingGap, b.floatingGap, 0.0, 0.42, 0.14),

        leafType,
        leafSize: mixNum(a.leafSize, b.leafSize, 0.30, 0.92, 0.22),
        leafDensity: mixNum(a.leafDensity, b.leafDensity, 0.38, 1.0, 0.20),
        leafHue: mixHue(a.leafHue, b.leafHue, gen < 2 ? 20 : 55 + naturalWeird * 70),
        leafSat: mixNum(a.leafSat, b.leafSat, 32, gen < 2 ? 62 : 90, 0.24),
        leafLight: mixNum(a.leafLight, b.leafLight, 30, 62, 0.20),
        variegation: mixNum(a.variegation, b.variegation, 0.0, 0.95, 0.22),

        bloomType,
        petalCount: Math.round(mixNum(a.petalCount, b.petalCount, 3, 10, 0.30)),
        bloomSize: mixNum(a.bloomSize, b.bloomSize, 0.26, 0.85, 0.24),
        bloomHue: mixHue(a.bloomHue, b.bloomHue, gen < 2 ? 45 : 130),
        bloomGlow: mixNum(a.bloomGlow, b.bloomGlow, 0.0, 1.0, 0.15),
        chromaticShift: mixNum(a.chromaticShift, b.chromaticShift, 0.0, 1.0, 0.12),
        orbiter,

        swaySpeed: mixNum(a.swaySpeed, b.swaySpeed, 0.8, 3.0, 0.22),
        swayAmp: mixNum(a.swayAmp, b.swayAmp, 0.03, 0.16, 0.22),
        breathPulse: mixNum(a.breathPulse, b.breathPulse, 0.0, 0.20, 0.15),

        potShape,
        potHue: mixHue(a.potHue, b.potHue, gen < 2 ? 14 : 65),
        potRimHue: mixHue(a.potRimHue, b.potRimHue, gen < 2 ? 18 : 85)
    };

    // Rare natural magical & archetype mutations
    if (rareNaturalHit()) {
        const roll = Math.random();
        if (roll < 0.24) {
            dna.plantType = pick(['mycelium', 'pollinator', 'carnivore', 'nectar']);
            if (dna.plantType === 'carnivore') dna.bloomType = 'flytrap';
            if (dna.plantType === 'mycelium') dna.bloomType = 'mushroom';
        } else if (roll < 0.48) {
            dna.bloomType = pick(['mushroom', 'lantern']);
            dna.bloomGlow = Math.max(dna.bloomGlow, rand(0.35, 0.75));
            dna.orbiter = pick(['pollen', 'fireflies', 'spores']);
        } else if (roll < 0.72 && gen >= 2) {
            dna.bloomType = 'eye';
            dna.breathPulse = Math.max(dna.breathPulse, rand(0.06, 0.14));
        } else if (gen >= 3) {
            dna.bloomType = pick(['crystal_star', 'halo_orb']);
            dna.leafType = pick(['crystal', 'ribbon']);
            dna.floatingGap = Math.max(dna.floatingGap, rand(0.12, 0.30));
            dna.orbiter = pick(['mini_moons', 'halo_rings']);
        }
    }

    // Serum Catalysts
    if (serumId === 'wild_spores') {
        dna.plantType = pick(['carnivore', 'mycelium', 'nectar', 'pollinator']);
        if (dna.plantType === 'carnivore') { dna.bloomType = 'flytrap'; dna.bloomHue = 350; dna.overwaterLimit = 96; }
        if (dna.plantType === 'mycelium') { dna.bloomType = 'mushroom'; dna.overwaterLimit = 98; dna.droughtResist = 0.25; }
        if (dna.plantType === 'nectar') { dna.bloomType = 'lotus'; dna.orbiter = 'pollen'; }
        if (dna.plantType === 'pollinator') { dna.orbiter = 'spores'; }
    } else if (serumId === 'fey_pollen') {
        dna.bloomType = pick(['mushroom', 'lantern', 'lotus']);
        dna.bloomGlow = Math.max(dna.bloomGlow, rand(0.55, 0.95));
        dna.orbiter = pick(['fireflies', 'spores', 'pollen']);
        if (Math.random() < 0.5) dna.plantType = pick(['pollinator', 'mycelium', 'nectar']);
    } else if (serumId === 'ocular_dew') {
        dna.bloomType = 'eye';
        dna.bloomSize = clamp(dna.bloomSize + 0.16, 0.42, 0.92);
        dna.breathPulse = Math.max(dna.breathPulse, rand(0.08, 0.18));
    } else if (serumId === 'astral_elixir') {
        dna.bloomType = pick(['crystal_star', 'halo_orb']);
        dna.leafType = pick(['crystal', 'ribbon']);
        dna.floatingGap = Math.max(dna.floatingGap, rand(0.18, 0.38));
        dna.orbiter = pick(['mini_moons', 'halo_rings']);
        dna.bloomGlow = Math.max(dna.bloomGlow, 0.75);
    } else if (serumId === 'prismatic_tonic') {
        dna.chromaticShift = Math.max(dna.chromaticShift, rand(0.55, 1.0));
        dna.variegation = Math.max(dna.variegation, rand(0.70, 1.0));
        dna.leafSat = 92;
    } else if (serumId === 'relic_clay') {
        dna.potShape = pick(['chalice', 'hex_crystal', 'floating_stone']);
        dna.potHue = rand(0, 360);
        dna.potRimHue = (dna.potHue + rand(40, 160)) % 360;
    }

    // Keep succulent/carnivore care stats aligned with archetype
    if (dna.plantType === 'succulent') {
        dna.droughtResist = Math.max(0.78, dna.droughtResist);
        dna.overwaterLimit = Math.min(82, dna.overwaterLimit);
    } else if (dna.plantType === 'mycelium' || dna.plantType === 'carnivore') {
        dna.overwaterLimit = Math.max(95, dna.overwaterLimit);
    }

    const names = generatePlantNames(dna);
    return {
        id: nextPlantId++,
        slot: -1,
        seed: Math.floor(Math.random() * 999999),
        gen,
        name: names.common,
        latin: names.latin,
        parents: [pA.name, pB.name],
        growth: 0.08,
        growDuration: getGrowDuration(gen),
        hydration: 68,
        hunger: 80,
        health: 100,
        dead: false,
        pollenTimer: 0,
        dna
    };
}
