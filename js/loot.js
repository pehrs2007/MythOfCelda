// MythOfCelda - Borderlands-Style Procedural Loot & Wild Quirk Engine

export const RARITIES = [
    { id: 'common',    name: 'Common',    color: '#d8dee9', mult: 1.0,  quirks: 0, weight: 46 },
    { id: 'uncommon',  name: 'Uncommon',  color: '#5ee370', mult: 1.3,  quirks: 1, weight: 30 },
    { id: 'rare',      name: 'Rare',      color: '#4ea8ff', mult: 1.65, quirks: 1, weight: 15 },
    { id: 'epic',      name: 'Epic',      color: '#c471ff', mult: 2.1,  quirks: 2, weight: 7  },
    { id: 'legendary', name: 'Legendary', color: '#ffae2b', mult: 2.75, quirks: 2, weight: 2  }
];

const WEAPON_ARCHETYPES = [
    { base: 'Broadsword', style: 'melee',  dmg: 6,  spd: 1.0,  range: 22, icon: 'SWORD' },
    { base: 'Claymore',   style: 'melee',  dmg: 9,  spd: 0.78, range: 28, icon: 'SWORD' },
    { base: 'Rapier',     style: 'melee',  dmg: 5,  spd: 1.35, range: 24, icon: 'SWORD' },
    { base: 'Warhammer',  style: 'melee',  dmg: 10, spd: 0.72, range: 24, icon: 'SWORD' },
    { base: 'Rune Blade', style: 'hybrid', dmg: 7,  spd: 1.05, range: 22, icon: 'SWORD' },
    { base: 'Arcane Wand',style: 'ranged', dmg: 5,  spd: 1.15, range: 20, icon: 'SCROLL' },
    { base: 'Boomerang',  style: 'ranged', dmg: 6,  spd: 1.0,  range: 20, icon: 'GOLD_COIN' }
];

const SHIELD_ARCHETYPES = [
    { base: 'Kite Shield',   armor: 2, hpBonus: 2, icon: 'SHIELD' },
    { base: 'Tower Aegis',   armor: 4, hpBonus: 4, icon: 'SHIELD' },
    { base: 'Buckler',       armor: 1, hpBonus: 2, icon: 'SHIELD' },
    { base: 'Spell Ward',    armor: 2, hpBonus: 3, icon: 'SHIELD' }
];

const PREFIXES = [
    'Gilded', 'Rusted', 'Screaming', 'Wobbly', 'Royal', 'Cursed', 'Turbo',
    'Chubby', 'Astral', 'Goblin-Forged', 'Crispy', 'Chaotic', 'Elder', 'Bouncy',
    'Dread', 'Sparkling', 'Feral', 'Spicy', 'Ancient', 'Lucky'
];

const SUFFIXES = [
    'of Doom', 'of the Goose', 'of Greed', 'of Blasting', 'of the Lich',
    'of Reckoning', 'of Zoomies', 'of Infinite Rubies', 'of Bonking',
    'of Frostbite', 'of Thunder', 'of the Village Idiot', 'of Vampires', 'of Chaos'
];

// Wild Borderlands-style gameplay-modifying quirks!
export const QUIRK_POOL = [
    { id: 'vampiric',   label: 'Vampiric',       desc: 'Heals +1 HP every 3rd hit',            type: 'weapon' },
    { id: 'explosive',  label: 'Explosive',      desc: 'Hits detonate in a fiery AoE blast!',  type: 'weapon' },
    { id: 'chain',      label: 'Chain Zap',      desc: 'Arcs lightning to nearby foes',        type: 'weapon' },
    { id: 'splitshot',  label: 'Triple Bolt',    desc: 'Swings launch 3 spread energy bolts',  type: 'weapon' },
    { id: 'knockback',  label: 'Mega Bonk',      desc: 'Launches enemies flying backward!',    type: 'weapon' },
    { id: 'frost',      label: 'Frostbite',      desc: 'Chills & slows enemies by 55%',        type: 'weapon' },
    { id: 'greedy',     label: 'Ruby Pinata',    desc: 'Hits shake bonus Rubies off foes!',    type: 'weapon' },
    { id: 'berserk',    label: 'Berserker',      desc: '+60% dmg when under half health',      type: 'weapon' },
    { id: 'boomerang',  label: 'Ricochet',       desc: 'Fires bouncing energy orbs off walls', type: 'weapon' },
    { id: 'cursed',     label: 'Glass Cannon',   desc: '+85% dmg, but drains 1 HP on swing!',  type: 'weapon' },
    { id: 'critstorm',  label: 'Crit-o-Matic',   desc: '+35% critical strike chance (2x dmg)', type: 'weapon' },
    { id: 'thorns',     label: 'Spiky Thorns',   desc: 'Reflects 60% damage back at attackers',type: 'shield' },
    { id: 'magnet',     label: 'Ruby Magnet',    desc: 'Pulls nearby Rubies & Hearts to you',  type: 'shield' },
    { id: 'swift',      label: 'Zoomies',        desc: '+22% movement speed',                  type: 'shield' },
    { id: 'regen',      label: 'Mossy Regen',    desc: 'Slowly regenerates HP out of combat',  type: 'shield' },
    { id: 'explosive_blk', label: 'Nova Guard',  desc: 'Taking damage blasts foes away!',      type: 'shield' }
];

const FLAVOR_LINES = [
    '"Why does it hum when I swing it?"',
    '"Warning: May spontaneously combust goblins."',
    '"Forged by a wizard who drank too much mana."',
    '"100% certified dungeon-grade nonsense."',
    '"It whispers terrible puns in your pocket."',
    '"Slightly sticky, undeniably legendary."',
    '"Approved by 9 out of 10 village blacksmiths."',
    '"Handle with care. Or don\'t. It likes chaos."'
];

let nextItemUid = 1;

function pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
}

export function rollRarity(luckBonus = 0, minRarityIdx = 0) {
    // luckBonus shifts weights toward rarer tiers
    const weights = RARITIES.map((r, i) => {
        if (i < minRarityIdx) return 0;
        if (i === 0) return Math.max(10, r.weight - luckBonus * 12);
        return r.weight + luckBonus * (i * 4.5);
    });
    const total = weights.reduce((a, b) => a + b, 0);
    let roll = Math.random() * total;
    for (let i = 0; i < RARITIES.length; i++) {
        roll -= weights[i];
        if (roll <= 0) return RARITIES[i];
    }
    return RARITIES[minRarityIdx];
}

export function generateLoot(level = 1, luckBonus = 0, forcedSlot = null, minRarityIdx = 0) {
    const rarity = rollRarity(luckBonus, minRarityIdx);
    const slot = forcedSlot || (Math.random() < 0.68 ? 'weapon' : 'shield');
    const levelScale = 1 + (level - 1) * 0.28;
    const prefix = pick(PREFIXES);
    const suffix = rarity.id === 'common' ? '' : ' ' + pick(SUFFIXES);

    const eligibleQuirks = QUIRK_POOL.filter(q => q.type === slot);
    const quirks = [];
    const quirkCount = rarity.quirks + (Math.random() < 0.25 ? 1 : 0);
    for (let i = 0; i < quirkCount && eligibleQuirks.length > quirks.length; i++) {
        const q = pick(eligibleQuirks);
        if (!quirks.find(x => x.id === q.id)) quirks.push(q);
    }

    if (slot === 'weapon') {
        const arch = pick(WEAPON_ARCHETYPES);
        const variance = 0.88 + Math.random() * 0.28;
        let damage = Math.max(2, Math.round(arch.dmg * levelScale * rarity.mult * variance));
        const speed = +(arch.spd * (0.9 + Math.random() * 0.25)).toFixed(2);
        const crit = Math.round((5 + (rarity.mult - 1) * 10 + Math.random() * 8) + (quirks.some(q => q.id === 'critstorm') ? 35 : 0));
        if (quirks.some(q => q.id === 'cursed')) damage = Math.round(damage * 1.85);
        const value = Math.round(damage * 4.5 * rarity.mult);

        return {
            uid: nextItemUid++,
            slot: 'weapon',
            name: `${prefix} ${arch.base}${suffix}`,
            archetype: arch.base,
            style: arch.style,
            rarity,
            level,
            damage,
            speed,
            range: arch.range,
            crit,
            quirks,
            flavor: rarity.id === 'legendary' || rarity.id === 'epic' ? pick(FLAVOR_LINES) : '',
            value,
            icon: arch.icon
        };
    } else {
        const arch = pick(SHIELD_ARCHETYPES);
        const variance = 0.9 + Math.random() * 0.25;
        const armor = Math.max(1, Math.round(arch.armor * levelScale * rarity.mult * variance));
        const hpBonus = Math.round(arch.hpBonus * rarity.mult + level);
        const value = Math.round((armor * 6 + hpBonus * 3) * rarity.mult);

        return {
            uid: nextItemUid++,
            slot: 'shield',
            name: `${prefix} ${arch.base}${suffix}`,
            archetype: arch.base,
            rarity,
            level,
            armor,
            hpBonus,
            quirks,
            flavor: rarity.id === 'legendary' || rarity.id === 'epic' ? pick(FLAVOR_LINES) : '',
            value,
            icon: arch.icon
        };
    }
}

export function createStarterWeapon() {
    return {
        uid: nextItemUid++,
        slot: 'weapon',
        name: 'Apprentice Iron Blade',
        archetype: 'Broadsword',
        style: 'melee',
        rarity: RARITIES[0],
        level: 1,
        damage: 6,
        speed: 1.05,
        range: 22,
        crit: 8,
        quirks: [],
        flavor: '"Reliable, humble, ready for adventure."',
        value: 10,
        icon: 'SWORD'
    };
}

export function createStarterShield() {
    return {
        uid: nextItemUid++,
        slot: 'shield',
        name: 'Oak Kite Shield',
        archetype: 'Kite Shield',
        rarity: RARITIES[0],
        level: 1,
        armor: 1,
        hpBonus: 2,
        quirks: [],
        flavor: '"Blocks arrows and bad decisions."',
        value: 8,
        icon: 'SHIELD'
    };
}
