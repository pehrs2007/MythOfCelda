// MythOfCelda - Leveling System & 3-Branch Skill Tree

export const SKILL_TREE = [
    // BLADE BRANCH
    {
        id: 'blade_power', branch: 'Blade', tier: 1, maxRank: 3, req: null,
        name: 'Keen Edge', icon: '⚔️',
        desc: '+20% weapon damage per rank.'
    },
    {
        id: 'blade_crit', branch: 'Blade', tier: 2, maxRank: 3, req: 'blade_power',
        name: 'Heartseeker', icon: '💥',
        desc: '+8% crit chance & +15% attack speed per rank.'
    },
    {
        id: 'blade_wave', branch: 'Blade', tier: 3, maxRank: 1, req: 'blade_crit',
        name: 'Hero Beam', icon: '✨',
        desc: 'Sword swings fire a piercing energy wave!'
    },
    // ARCANE & LOOT BRANCH
    {
        id: 'arcane_luck', branch: 'Arcane', tier: 1, maxRank: 3, req: null,
        name: 'Treasure Hunter', icon: '💎',
        desc: '+35% rarer loot drops & +25% bonus Rubies per rank.'
    },
    {
        id: 'arcane_nova', branch: 'Arcane', tier: 2, maxRank: 3, req: 'arcane_luck',
        name: 'Arcane Burst', icon: '🔮',
        desc: 'B-Button casts a stronger radial spell nova (-20% cooldown/rank).'
    },
    {
        id: 'arcane_chain', branch: 'Arcane', tier: 3, maxRank: 1, req: 'arcane_nova',
        name: 'Stormcaller', icon: '⚡',
        desc: 'All attacks have a 35% chance to strike foes with lightning!'
    },
    // VITALITY BRANCH
    {
        id: 'vit_hearts', branch: 'Vitality', tier: 1, maxRank: 3, req: null,
        name: 'Heart Container', icon: '❤️',
        desc: '+6 Max HP & instant full heal per rank.'
    },
    {
        id: 'vit_stride', branch: 'Vitality', tier: 2, maxRank: 3, req: 'vit_hearts',
        name: 'Wind Strider', icon: '🥾',
        desc: '+10% move speed & +2 Armor per rank.'
    },
    {
        id: 'vit_phoenix', branch: 'Vitality', tier: 3, maxRank: 1, req: 'vit_stride',
        name: 'Second Wind', icon: '🔥',
        desc: 'Defeating an enemy heals +2 HP and grants brief speed burst!'
    }
];

export function xpForLevel(level) {
    return Math.round(45 * Math.pow(level, 1.48));
}

export function canUnlockSkill(skillId, unlockedRanks, skillPoints) {
    if (skillPoints <= 0) return false;
    const node = SKILL_TREE.find(s => s.id === skillId);
    if (!node) return false;
    const cur = unlockedRanks[skillId] || 0;
    if (cur >= node.maxRank) return false;
    if (node.req && !(unlockedRanks[node.req] > 0)) return false;
    return true;
}

export function computeSkillBonuses(ranks) {
    return {
        dmgMult: 1 + (ranks.blade_power || 0) * 0.20,
        critBonus: (ranks.blade_crit || 0) * 8,
        atkSpeedMult: 1 + (ranks.blade_crit || 0) * 0.15,
        heroBeam: (ranks.blade_wave || 0) > 0,
        luckBonus: (ranks.arcane_luck || 0) * 0.45,
        rubyMult: 1 + (ranks.arcane_luck || 0) * 0.25,
        novaRank: (ranks.arcane_nova || 0),
        stormcaller: (ranks.arcane_chain || 0) > 0,
        maxHpBonus: (ranks.vit_hearts || 0) * 6,
        speedMult: 1 + (ranks.vit_stride || 0) * 0.10,
        armorBonus: (ranks.vit_stride || 0) * 2,
        secondWind: (ranks.vit_phoenix || 0) > 0
    };
}
