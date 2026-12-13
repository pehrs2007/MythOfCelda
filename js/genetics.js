// POTTERY & POLLEN — 28-Parameter Procedural Plant Genetics & Escalating Evolution Engine

export const LEAF_TYPES = ['round', 'pointed', 'fern', 'succulent', 'heart', 'needle', 'crystal', 'ribbon'];
export const BLOOM_TYPES = ['none', 'bud', 'daisy', 'tulip', 'lotus', 'mushroom', 'lantern', 'eye', 'crystal_star', 'halo_orb'];
export const POT_SHAPES = ['terracotta', 'bowl', 'tall_vase', 'chalice', 'hex_crystal', 'floating_stone'];
export const ORBITER_TYPES = ['none', 'pollen', 'fireflies', 'spores', 'mini_moons', 'halo_rings'];

export const TIERS = [
    { minGen: 0,  name: 'Mundane',    color: '#9db88a', desc: 'A humble windowsill houseplant.' },
    { minGen: 2,  name: 'Botanical',  color: '#6ad19b', desc: 'Unusual cultivar with striking traits.' },
    { minGen: 4,  name: 'Whimsical',  color: '#5ec8f2', desc: 'Faintly magical greenhouse oddity.' },
    { minGen: 6,  name: 'Arcane',     color: '#c77dff', desc: 'Defies normal botany & gravity.' },
    { minGen: 8,  name: 'Surreal',    color: '#ff8fab', desc: 'Reality bends gently around its pot.' },
    { minGen: 10, name: 'Cosmic',     color: '#ffd166', desc: 'An eldritch botanical deity.' }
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

// Seeded PRNG per plant so its 3D geometry is deterministic!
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
    const gen = dna.gen;
    const adjMundane = ['Common', 'Garden', 'Window', 'Potted', 'Humble', 'Sweet', 'Meadow', 'Cottage'];
    const adjBotan   = ['Velvet', 'Spiral', 'Gilded', 'Spotted', 'Weeping', 'Crimson', 'Silver', 'Twisted'];
    const adjWhim    = ['Glowing', 'Whispering', 'Dewdrop', 'Moonlit', 'Bouncing', 'Lantern', 'Fungal', 'Singing'];
    const adjArcane  = ['Floating', 'Prismatic', 'Staring', 'Runic', 'Crystalline', 'Phantom', 'Aether', 'Blinking'];
    const adjCosmic  = ['Eldritch', 'Astral', 'Hyperbolic', 'Nebula', 'Infinite', 'Celestial', 'Void-Born', 'Fractal'];

    const adjPool = gen < 2 ? adjMundane : (gen < 4 ? adjBotan : (gen < 6 ? adjWhim : (gen < 9 ? adjArcane : adjCosmic)));

    const nounsByBloom = {
        none:         ['Basil', 'Fern', 'Ivy', 'Sprout', 'Jade', 'Moss'],
        bud:          ['Clover', 'Mint', 'Thyme', 'Sage', 'Bramble'],
        daisy:        ['Daisy', 'Chamomile', 'Aster', 'Sunleaf'],
        tulip:        ['Tulip', 'Bellcup', 'Crocus', 'Chalice'],
        lotus:        ['Lotus', 'Orchid', 'Waterlily', 'Blossom'],
        mushroom:     ['Toadstool', 'Morel', 'Sporecap', 'Mycelia'],
        lantern:      ['Lanternpod', 'Glowbell', 'Wispbulb', 'Emberfruit'],
        eye:          ['Gazer', 'Oculus', 'Peepbloom', 'Watcher'],
        crystal_star: ['Shardbloom', 'Prismthorn', 'Starfacet', 'Geode'],
        halo_orb:     ['Solaris', 'Orbitia', 'Singularity', 'Halo-Root']
    };

    const noun = pick(nounsByBloom[dna.bloomType] || nounsByBloom.none);
    const adj = pick(adjPool);
    const common = `${adj} ${noun}`;

    const latPrefix = ['Flora', 'Herb', 'Myco', 'Lumi', 'Chroma', 'Oculi', 'Astro', 'Aether', 'Vorti', 'Chrono'];
    const latSuffix = ['folia', 'spira', 'bulbosa', 'lux', 'mirabilis', 'cosmos', 'oculata', 'levitas', 'flora'];
    const pIdx = clamp(Math.floor(gen * 0.8 + Math.random() * 2), 0, latPrefix.length - 1);
    const latin = `${latPrefix[pIdx]} ${pick(latSuffix)}`;

    return { common, latin };
}

export function createStarterPlants() {
    const basil = {
        id: nextPlantId++,
        seed: 1011,
        gen: 0,
        parents: null,
        growth: 1.0,
        watered: false,
        dna: {
            gen: 0,
            // Structure (10 params)
            branchDepth: 2,
            branchCount: 2,
            branchSpread: 0.42,
            branchTwist: 0.12,
            branchCurvature: 0.08,
            stemThickness: 0.13,
            stemHeight: 1.05,
            symmetry: 3,
            asymmetry: 0.12,
            floatingGap: 0.0,
            // Foliage (6 params)
            leafType: 'round',
            leafSize: 0.48,
            leafDensity: 0.65,
            leafHue: 118,
            leafSat: 52,
            leafLight: 42,
            variegation: 0.08,
            // Blooms & Oddities (7 params)
            bloomType: 'bud',
            petalCount: 4,
            bloomSize: 0.28,
            bloomHue: 55,
            bloomGlow: 0.0,
            chromaticShift: 0.0,
            orbiter: 'none',
            // Animation (2 params)
            swaySpeed: 1.2,
            swayAmp: 0.05,
            breathPulse: 0.0,
            // Pot (3 params)
            potShape: 'terracotta',
            potHue: 18,
            potRimHue: 22
        }
    };
    basil.name = 'Common Basil';
    basil.latin = 'Flora herbacea';

    const fern = {
        id: nextPlantId++,
        seed: 2027,
        gen: 0,
        parents: null,
        growth: 1.0,
        watered: false,
        dna: {
            gen: 0,
            branchDepth: 2,
            branchCount: 3,
            branchSpread: 0.62,
            branchTwist: 0.05,
            branchCurvature: -0.28, // gentle droop
            stemThickness: 0.10,
            stemHeight: 1.15,
            symmetry: 4,
            asymmetry: 0.15,
            floatingGap: 0.0,
            leafType: 'fern',
            leafSize: 0.56,
            leafDensity: 0.78,
            leafHue: 138,
            leafSat: 48,
            leafLight: 36,
            variegation: 0.05,
            bloomType: 'none',
            petalCount: 4,
            bloomSize: 0.25,
            bloomHue: 95,
            bloomGlow: 0.0,
            chromaticShift: 0.0,
            orbiter: 'none',
            swaySpeed: 1.5,
            swayAmp: 0.07,
            breathPulse: 0.0,
            potShape: 'terracotta',
            potHue: 22,
            potRimHue: 18
        }
    };
    fern.name = 'Window Fern';
    fern.latin = 'Filix vulgaris';

    const succulent = {
        id: nextPlantId++,
        seed: 3049,
        gen: 0,
        parents: null,
        growth: 1.0,
        watered: false,
        dna: {
            gen: 0,
            branchDepth: 1,
            branchCount: 3,
            branchSpread: 0.72,
            branchTwist: 0.20,
            branchCurvature: 0.18,
            stemThickness: 0.20,
            stemHeight: 0.68,
            symmetry: 5,
            asymmetry: 0.06,
            floatingGap: 0.0,
            leafType: 'succulent',
            leafSize: 0.54,
            leafDensity: 0.80,
            leafHue: 152,
            leafSat: 36,
            leafLight: 46,
            variegation: 0.12,
            bloomType: 'daisy',
            petalCount: 5,
            bloomSize: 0.34,
            bloomHue: 46,
            bloomGlow: 0.0,
            chromaticShift: 0.0,
            orbiter: 'none',
            swaySpeed: 0.9,
            swayAmp: 0.03,
            breathPulse: 0.0,
            potShape: 'bowl',
            potHue: 16,
            potRimHue: 24
        }
    };
    succulent.name = 'Stubby Jade';
    succulent.latin = 'Crassula minima';

    return [basil, fern, succulent];
}

// Cross-pollinate two plants! Weirdness & parameter wildness escalate naturally with generation!
export function crossPlants(pA, pB, chaosBoost = 0) {
    const a = pA.dna;
    const b = pB.dna;
    const gen = Math.max(pA.gen, pB.gen) + 1;
    // Escalation factor: 0.0 at Gen 1 -> 1.0+ at Gen 10+
    const weird = clamp((gen - 0.5) / 9.5 + chaosBoost * 0.22, 0.04, 1.35);
    const mutRate = 0.28 + weird * 0.45;

    const mixNum = (va, vb, lo, hi, scale = 0.22) => {
        const base = lerp(va, vb, rand(0.2, 0.8));
        const mut = (Math.random() < mutRate) ? rand(-1, 1) * (hi - lo) * scale * (0.45 + weird) : 0;
        return clamp(base + mut, lo, hi);
    };

    const mixHue = (ha, hb, maxDrift) => {
        let diff = ((hb - ha + 540) % 360) - 180;
        let h = ha + diff * rand(0.2, 0.8);
        if (Math.random() < mutRate) h += rand(-maxDrift, maxDrift);
        return ((h % 360) + 360) % 360;
    };

    // Unlock weirder categorical traits progressively by generation!
    const maxLeafIdx = clamp(3 + Math.floor(gen * 0.8), 3, LEAF_TYPES.length - 1);
    let leafType = Math.random() < 0.5 ? a.leafType : b.leafType;
    if (Math.random() < 0.22 + weird * 0.35) {
        leafType = LEAF_TYPES[Math.floor(Math.random() * (maxLeafIdx + 1))];
    }

    const maxBloomIdx = clamp(3 + Math.floor(gen * 0.95), 3, BLOOM_TYPES.length - 1);
    let bloomType = Math.random() < 0.5 ? a.bloomType : b.bloomType;
    if (Math.random() < 0.26 + weird * 0.42 || (gen >= 2 && bloomType === 'none' && Math.random() < 0.65)) {
        const minIdx = gen >= 5 ? 3 : 1;
        bloomType = BLOOM_TYPES[minIdx + Math.floor(Math.random() * (maxBloomIdx - minIdx + 1))];
    }

    const maxPotIdx = clamp(1 + Math.floor(gen * 0.65), 1, POT_SHAPES.length - 1);
    let potShape = Math.random() < 0.5 ? a.potShape : b.potShape;
    if (Math.random() < 0.20 + weird * 0.32) {
        potShape = POT_SHAPES[Math.floor(Math.random() * (maxPotIdx + 1))];
    }

    const maxOrbIdx = gen < 2 ? 1 : clamp(Math.floor(gen * 0.65), 1, ORBITER_TYPES.length - 1);
    let orbiter = Math.random() < 0.5 ? a.orbiter : b.orbiter;
    if (gen >= 2 && Math.random() < 0.24 + weird * 0.38) {
        orbiter = ORBITER_TYPES[Math.floor(Math.random() * (maxOrbIdx + 1))];
    }

    // Color escalation: earthy greens in Gen 0-1, wild vivid/neon in Gen 3+
    const leafHueDrift = gen < 2 ? 24 : (gen < 4 ? 75 : 170);
    const potHueDrift  = gen < 2 ? 18 : (gen < 4 ? 95 : 180);

    const dna = {
        gen,
        branchDepth: Math.round(mixNum(a.branchDepth, b.branchDepth, 1, gen >= 4 ? 4 : 3, 0.35)),
        branchCount: Math.round(mixNum(a.branchCount, b.branchCount, 2, gen >= 5 ? 5 : 4, 0.35)),
        branchSpread: mixNum(a.branchSpread, b.branchSpread, 0.25, 1.18, 0.26),
        branchTwist: mixNum(a.branchTwist, b.branchTwist, -1.6 * weird, 1.6 * weird, 0.35),
        branchCurvature: mixNum(a.branchCurvature, b.branchCurvature, -0.85, 0.95, 0.32),
        stemThickness: mixNum(a.stemThickness, b.stemThickness, 0.07, 0.26, 0.24),
        stemHeight: mixNum(a.stemHeight, b.stemHeight, 0.58, 1.48 + weird * 0.2, 0.25),
        symmetry: Math.round(mixNum(a.symmetry, b.symmetry, 2, gen >= 5 ? 8 : 6, 0.35)),
        asymmetry: mixNum(a.asymmetry, b.asymmetry, 0.04, 0.25 + weird * 0.55, 0.30),
        floatingGap: gen < 4 ? 0.0 : mixNum(a.floatingGap, b.floatingGap, 0.0, clamp((gen - 3) * 0.09, 0.05, 0.45), 0.45),

        leafType,
        leafSize: mixNum(a.leafSize, b.leafSize, 0.28, 0.88 + weird * 0.15, 0.25),
        leafDensity: mixNum(a.leafDensity, b.leafDensity, 0.35, 1.0, 0.22),
        leafHue: mixHue(a.leafHue, b.leafHue, leafHueDrift),
        leafSat: mixNum(a.leafSat, b.leafSat, 32, gen < 2 ? 62 : 95, 0.28),
        leafLight: mixNum(a.leafLight, b.leafLight, 30, gen < 3 ? 54 : 68, 0.22),
        variegation: mixNum(a.variegation, b.variegation, 0.0, gen < 2 ? 0.25 : 1.0, 0.35),

        bloomType,
        petalCount: Math.round(mixNum(a.petalCount, b.petalCount, 3, gen >= 4 ? 10 : 7, 0.35)),
        bloomSize: mixNum(a.bloomSize, b.bloomSize, 0.24, 0.65 + weird * 0.35, 0.28),
        bloomHue: mixHue(a.bloomHue, b.bloomHue, gen < 2 ? 55 : 180),
        bloomGlow: gen < 3 ? 0.0 : mixNum(a.bloomGlow, b.bloomGlow, 0.0, clamp((gen - 2) * 0.22, 0.2, 1.0), 0.45),
        chromaticShift: gen < 6 ? 0.0 : mixNum(a.chromaticShift, b.chromaticShift, 0.0, clamp((gen - 5) * 0.25, 0.15, 1.0), 0.45),
        orbiter,

        swaySpeed: mixNum(a.swaySpeed, b.swaySpeed, 0.7, 2.4 + weird * 1.4, 0.25),
        swayAmp: mixNum(a.swayAmp, b.swayAmp, 0.03, 0.10 + weird * 0.12, 0.28),
        breathPulse: gen < 4 ? 0.0 : mixNum(a.breathPulse, b.breathPulse, 0.0, clamp((gen - 3) * 0.04, 0.03, 0.22), 0.4),

        potShape,
        potHue: mixHue(a.potHue, b.potHue, potHueDrift),
        potRimHue: mixHue(a.potRimHue, b.potRimHue, potHueDrift + 30)
    };

    const names = generatePlantNames(dna);
    return {
        id: nextPlantId++,
        seed: Math.floor(Math.random() * 999999),
        gen,
        name: names.common,
        latin: names.latin,
        parents: [pA.name, pB.name],
        growth: 0.12, // Sprouts up!
        watered: false,
        dna
    };
}

export function getWeirdnessScore(dna) {
    let score = dna.gen * 8;
    if (dna.floatingGap > 0.05) score += 18;
    if (dna.bloomGlow > 0.2) score += 12;
    if (dna.chromaticShift > 0.1) score += 22;
    if (dna.bloomType === 'eye' || dna.bloomType === 'halo_orb' || dna.bloomType === 'crystal_star') score += 18;
    if (dna.orbiter !== 'none') score += 14;
    if (dna.potShape === 'floating_stone' || dna.potShape === 'hex_crystal') score += 15;
    if (Math.abs(dna.branchTwist) > 0.6) score += 10;
    return Math.min(999, Math.round(score));
}
