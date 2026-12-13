// MythOfCelda - 16x16 Sprite Sheet Loader & Renderer
export class SpriteAtlas {
    constructor() {
        this.sheets = {};
        this.ready = false;
        this.sources = {
            overworld: 'assets/tilesets/overworld.png',
            dungeon: 'assets/tilesets/dungeon.png',
            hero: 'assets/sprites/hero.png',
            enemies: 'assets/sprites/enemies.png',
            items: 'assets/sprites/items_ui.png',
            extra: 'assets/sprites/world_extra.png'
        };
    }

    async loadAll() {
        const entries = Object.entries(this.sources);
        await Promise.all(entries.map(([key, src]) => new Promise((resolve) => {
            const img = new Image();
            img.onload = () => { this.sheets[key] = img; resolve(); };
            img.onerror = () => { console.warn('Failed to load sheet:', src); resolve(); };
            img.src = src;
        })));
        this.ready = true;
    }

    // Draws a 16x16 tile by index from a 4-column sprite sheet
    drawTile(ctx, sheetName, index, dx, dy, size = 16) {
        const img = this.sheets[sheetName];
        if (!img) return;
        const cols = Math.max(1, Math.floor(img.width / 16));
        const sx = (index % cols) * 16;
        const sy = Math.floor(index / cols) * 16;
        ctx.drawImage(img, sx, sy, 16, 16, Math.round(dx), Math.round(dy), size, size);
    }
}

// Tile & Sprite Index Maps matching our generated sheets
export const OW = {
    GRASS: 0, FLOWERS: 1, DIRT: 2, COBBLE: 3,
    WATER1: 4, WATER2: 5, BRIDGE: 6, TREE: 7,
    MOUNTAIN: 8, CAVE: 9, CASTLE: 10, BUSH: 11,
    DOOR: 12, SIGN: 13, CHEST_CLOSED: 14, CHEST_OPEN: 15
};

export const DG = {
    FLOOR: 0, CRACKED: 1, WALL: 2, TORCH1: 3,
    TORCH2: 4, GATE: 5, BOSS_DOOR: 6, STAIRS: 7,
    PLATE: 8, SPIKES: 9, STATUE: 10, PIT: 11
};

export const HERO = {
    DOWN1: 0, DOWN2: 1, UP1: 2, UP2: 3,
    RIGHT1: 4, RIGHT2: 5, LEFT1: 6, LEFT2: 7,
    ATK_DOWN: 8, ATK_RIGHT: 9, ATK_LEFT: 10, ATK_UP: 11,
    VICTORY: 12
};

export const ENEMY = {
    SLIME1: 0, SLIME2: 1, SKELETON1: 2, SKELETON2: 3,
    GOBLIN1: 4, GOBLIN2: 5, BAT1: 6, BAT2: 7,
    KNIGHT1: 8, KNIGHT2: 9, FIRESLIME1: 10, FIRESLIME2: 11
};

export const ITEM = {
    HEART_FULL: 0, HEART_HALF: 1, HEART_EMPTY: 2, GEM_GREEN: 3,
    GOLD_COIN: 4, SWORD: 5, SHIELD: 6, POTION_RED: 7,
    POTION_BLUE: 8, KEY: 9, BOMB: 10, SCROLL: 11
};

export const EXTRA = {
    HOUSE_ROOF: 0, HOUSE_WALL: 1, RUIN_PILLAR: 2, RUIN_FLOOR: 3,
    FOUNTAIN: 4, NPC_ELDER: 5, NPC_MERCHANT: 6, NPC_SMITH: 7,
    BOSS1: 8, BOSS2: 9, RUBY_RED: 10, RUBY_BLUE: 11
};
