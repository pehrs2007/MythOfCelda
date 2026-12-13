// MythOfCelda - NPCs, Branching Dialogue, Procedural Quests, and Ruby Trading
import { generateLoot } from './loot.js';

let nextQuestId = 1;

export function createQuestForNpc(npc, playerLevel, worldInfo) {
    const roll = Math.random();
    if (npc.role === 'elder' && roll < 0.45) {
        const targetCount = 4 + Math.min(8, playerLevel * 2);
        return {
            id: nextQuestId++,
            title: 'Purge the Wilds',
            giver: npc.name,
            type: 'kill_any',
            target: targetCount,
            progress: 0,
            desc: `Slay ${targetCount} monsters roaming the realm.`,
            rewardRubies: 35 + playerLevel * 18,
            rewardXp: 55 + playerLevel * 25,
            rewardLootMinRarity: 2, // Guaranteed Rare+
            completed: false,
            turnedIn: false
        };
    } else if (roll < 0.72) {
        const targetCount = 1;
        return {
            id: nextQuestId++,
            title: 'Dungeon Delver',
            giver: npc.name,
            type: 'kill_boss',
            target: targetCount,
            progress: 0,
            desc: `Enter a Dungeon cave and defeat the Dread Lich boss!`,
            rewardRubies: 90 + playerLevel * 35,
            rewardXp: 120 + playerLevel * 45,
            rewardLootMinRarity: 3, // Guaranteed Epic+
            completed: false,
            turnedIn: false
        };
    } else {
        const targetCount = 3 + Math.min(5, playerLevel);
        return {
            id: nextQuestId++,
            title: 'Relic Scavenger',
            giver: npc.name,
            type: 'open_chest',
            target: targetCount,
            progress: 0,
            desc: `Open ${targetCount} treasure chests in ruins or dungeons.`,
            rewardRubies: 50 + playerLevel * 20,
            rewardXp: 70 + playerLevel * 25,
            rewardLootMinRarity: 2,
            completed: false,
            turnedIn: false
        };
    }
}

export function generateMerchantStock(playerLevel, luckBonus = 0) {
    return {
        consumables: [
            { id: 'potion_red', name: 'Crimson Potion', desc: 'Restores 12 HP', price: 15, icon: 'POTION_RED' },
            { id: 'key',        name: 'Dungeon Key',    desc: 'Unlocks iron gates', price: 25, icon: 'KEY' },
            { id: 'mystery',    name: 'Chaos Chest',    desc: 'Random Rare+ quirky loot!', price: 45 + playerLevel * 15, icon: 'SCROLL' }
        ],
        gear: [
            generateLoot(playerLevel, luckBonus + 0.3, 'weapon', 1),
            generateLoot(playerLevel, luckBonus + 0.3, 'shield', 1),
            generateLoot(playerLevel + 1, luckBonus + 0.6, null, 2)
        ]
    };
}

export function getNpcGreeting(npc, activeQuests) {
    const myQuest = activeQuests.find(q => q.giver === npc.name && !q.turnedIn);
    if (myQuest && myQuest.completed) {
        return `Splendid work, hero! You finished "${myQuest.title}"! Claim your Rubies & quirky gear!`;
    }
    if (myQuest) {
        return `Still working on "${myQuest.title}" (${myQuest.progress}/${myQuest.target})? Stay sharp out there!`;
    }
    const lines = {
        elder: [
            'Welcome, traveler! Ancient ruins and dark dungeons shift every age in Celda.',
            'Our village fountain heals all wounds. Speak to me if you seek a noble quest!'
        ],
        merchant: [
            'Rubies! Lovely Rubies! I trade enchanted blades, potions, and Chaos Chests!',
            'Found weird glowing gear in the ruins? Sell your spares to me!'
        ],
        smith: [
            'Hear that? My anvil sings! Want to gamble Rubies on a wildly quirky weapon?',
            'Dungeon bosses hoard Legendary loot with absurd curses and powers.'
        ]
    };
    const pool = lines[npc.role] || lines.elder;
    return pool[Math.floor(Math.random() * pool.length)];
}
