// MythOfCelda - Seeded Procedural Overworld & Dungeon Generator
import { OW, DG, EXTRA } from './sprites.js';

// Fast deterministic PRNG (Mulberry32)
export function createRng(seed) {
    let a = seed >>> 0;
    return function () {
        a |= 0; a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

function hash2D(x, y, seed) {
    let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
    n = (n ^ (n >>> 13)) * 1274126177;
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function valueNoise(x, y, seed) {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf);
    const v = yf * yf * (3 - 2 * yf);
    const aa = hash2D(xi, yi, seed);
    const ba = hash2D(xi + 1, yi, seed);
    const ab = hash2D(xi, yi + 1, seed);
    const bb = hash2D(xi + 1, yi + 1, seed);
    return (aa * (1 - u) + ba * u) * (1 - v) + (ab * (1 - u) + bb * u) * v;
}

// Tile codes for Overworld
export const T_GRASS = 0;
export const T_FLOWERS = 1;
export const T_DIRT = 2;
export const T_COBBLE = 3;
export const T_WATER = 4;
export const T_BRIDGE = 5;
export const T_TREE = 6;
export const T_MOUNTAIN = 7;
export const T_CAVE = 8;
export const T_CASTLE = 9;
export const T_BUSH = 10;
export const T_SIGN = 11;
export const T_CHEST = 12;
export const T_CHEST_OPEN = 13;
export const T_HOUSE_ROOF = 14;
export const T_HOUSE_WALL = 15;
export const T_RUIN_FLOOR = 16;
export const T_RUIN_PILLAR = 17;
export const T_FOUNTAIN = 18;

// Tile codes for Dungeon
export const D_VOID = 100;
export const D_FLOOR = 101;
export const D_CRACKED = 102;
export const D_WALL = 103;
export const D_TORCH = 104;
export const D_GATE = 105;
export const D_BOSS_DOOR = 106;
export const D_STAIRS = 107;
export const D_PLATE = 108;
export const D_SPIKES = 109;
export const D_STATUE = 110;
export const D_CHEST = 111;
export const D_CHEST_OPEN = 112;

export function isSolidTile(t) {
    return (
        t === T_WATER || t === T_TREE || t === T_MOUNTAIN || t === T_CASTLE ||
        t === T_BUSH || t === T_SIGN || t === T_CHEST || t === T_CHEST_OPEN ||
        t === T_HOUSE_ROOF || t === T_HOUSE_WALL || t === T_RUIN_PILLAR || t === T_FOUNTAIN ||
        t === D_VOID || t === D_WALL || t === D_TORCH || t === D_GATE ||
        t === D_STATUE || t === D_CHEST || t === D_CHEST_OPEN
    );
}

export function generateOverworld(seed = Math.floor(Math.random() * 999999)) {
    const rng = createRng(seed);
    const W = 68, H = 68;
    const tiles = new Uint8Array(W * H);
    const setT = (x, y, v) => { if (x >= 0 && y >= 0 && x < W && y < H) tiles[y * W + x] = v; };
    const getT = (x, y) => (x >= 0 && y >= 0 && x < W && y < H) ? tiles[y * W + x] : T_MOUNTAIN;

    // 1. Base terrain via multi-octave value noise
    for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
            // Border mountain ring
            if (x <= 1 || y <= 1 || x >= W - 2 || y >= H - 2) {
                setT(x, y, T_MOUNTAIN);
                continue;
            }
            const n1 = valueNoise(x * 0.09, y * 0.09, seed);
            const n2 = valueNoise(x * 0.22, y * 0.22, seed + 77);
            const h = n1 * 0.72 + n2 * 0.28;

            if (h < 0.27) {
                setT(x, y, T_WATER);
            } else if (h > 0.76) {
                setT(x, y, T_MOUNTAIN);
            } else if (h > 0.62) {
                setT(x, y, rng() < 0.72 ? T_TREE : T_GRASS);
            } else {
                const r = rng();
                if (r < 0.08) setT(x, y, T_FLOWERS);
                else if (r < 0.14) setT(x, y, T_BUSH);
                else if (r < 0.17) setT(x, y, T_TREE);
                else setT(x, y, T_GRASS);
            }
        }
    }

    const structures = [];
    const npcs = [];
    const enemies = [];
    const dungeons = [];
    const chests = [];

    const clearRect = (cx, cy, rw, rh, fill = T_GRASS) => {
        for (let y = cy - rh; y <= cy + rh; y++) {
            for (let x = cx - rw; x <= cx + rw; x++) {
                if (x > 2 && y > 2 && x < W - 3 && y < H - 3) setT(x, y, fill);
            }
        }
    };

    const carveRoad = (x0, y0, x1, y1) => {
        let x = x0, y = y0;
        let guard = 0;
        while ((x !== x1 || y !== y1) && guard++ < 300) {
            const cur = getT(x, y);
            if (cur === T_WATER) setT(x, y, T_BRIDGE);
            else if (cur !== T_COBBLE && cur !== T_CAVE && cur !== T_FOUNTAIN && cur !== T_HOUSE_ROOF && cur !== T_HOUSE_WALL) {
                setT(x, y, T_DIRT);
            }
            if (x !== x1 && (y === y1 || rng() < 0.55)) x += Math.sign(x1 - x);
            else if (y !== y1) y += Math.sign(y1 - y);
        }
    };

    // 2. Starting Village at center
    const vx = Math.floor(W / 2), vy = Math.floor(H / 2);
    const buildVillage = (cx, cy, name, isStarter = false) => {
        clearRect(cx, cy, 6, 5, T_GRASS);
        // Cobblestone town square
        for (let y = cy - 2; y <= cy + 2; y++) {
            for (let x = cx - 3; x <= cx + 3; x++) setT(x, y, T_COBBLE);
        }
        // Healing Fountain in center
        setT(cx, cy, T_FOUNTAIN);
        // Cottages (2x2 roof+wall)
        const houseCoords = [
            [cx - 4, cy - 4], [cx + 2, cy - 4], [cx - 4, cy + 3], [cx + 2, cy + 3]
        ];
        for (const [hx, hy] of houseCoords) {
            setT(hx, hy, T_HOUSE_ROOF); setT(hx + 1, hy, T_HOUSE_ROOF);
            setT(hx, hy + 1, T_HOUSE_WALL); setT(hx + 1, hy + 1, T_HOUSE_WALL);
        }
        setT(cx + 4, cy, T_SIGN);

        // Village NPCs
        npcs.push({
            id: `npc_elder_${cx}_${cy}`, name: isStarter ? 'Elder Aldric' : 'Sage Rowena',
            role: 'elder', sprite: EXTRA.NPC_ELDER, x: (cx - 1) * 16, y: (cy - 1) * 16,
            village: name
        });
        npcs.push({
            id: `npc_merch_${cx}_${cy}`, name: isStarter ? 'Milo the Peddler' : 'Vex the Collector',
            role: 'merchant', sprite: EXTRA.NPC_MERCHANT, x: (cx + 2) * 16, y: (cy - 1) * 16,
            village: name
        });
        npcs.push({
            id: `npc_smith_${cx}_${cy}`, name: isStarter ? 'Garrick the Smith' : 'Bram Ironhand',
            role: 'smith', sprite: EXTRA.NPC_SMITH, x: (cx - 1) * 16, y: (cy + 2) * 16,
            village: name
        });

        structures.push({ type: 'village', name, x: cx, y: cy });
    };

    buildVillage(vx, vy, 'Oakhaven', true);

    // Second Outpost Village in a random quadrant
    const outAngle = rng() * Math.PI * 2;
    const ovx = Math.max(10, Math.min(W - 11, Math.round(vx + Math.cos(outAngle) * 20)));
    const ovy = Math.max(10, Math.min(H - 11, Math.round(vy + Math.sin(outAngle) * 20)));
    buildVillage(ovx, ovy, 'Briarstead', false);
    carveRoad(vx, vy + 3, ovx, ovy + 3);

    // 3. Ancient Ruins (4 structures with pillars, mossy floors, chests & guards)
    const ruinNames = ['Sunken Sanctum', 'Mossy Keep', 'Shattered Spire', 'Old Watchtower'];
    for (let i = 0; i < 4; i++) {
        const ang = (i * Math.PI * 0.5) + 0.4 + rng() * 0.5;
        const dist = 13 + rng() * 11;
        const rx = Math.max(8, Math.min(W - 9, Math.round(vx + Math.cos(ang) * dist)));
        const ry = Math.max(8, Math.min(H - 9, Math.round(vy + Math.sin(ang) * dist)));
        if (Math.hypot(rx - ovx, ry - ovy) < 10) continue;

        clearRect(rx, ry, 4, 4, T_RUIN_FLOOR);
        // Broken perimeter walls / pillars
        for (let dx = -4; dx <= 4; dx++) {
            if (Math.abs(dx) > 1 && rng() < 0.75) setT(rx + dx, ry - 4, T_CASTLE);
            if (Math.abs(dx) > 1 && rng() < 0.75) setT(rx + dx, ry + 4, T_CASTLE);
        }
        setT(rx - 3, ry - 2, T_RUIN_PILLAR);
        setT(rx + 3, ry - 2, T_RUIN_PILLAR);
        setT(rx - 3, ry + 2, T_RUIN_PILLAR);
        setT(rx + 3, ry + 2, T_RUIN_PILLAR);
        // Treasure Chest in center of ruin
        setT(rx, ry, T_CHEST);
        chests.push({ x: rx, y: ry, tier: 1 + (i % 2), opened: false });

        // Guard enemies
        const eTypes = ['skeleton', 'goblin', 'knight'];
        for (let g = 0; g < 3; g++) {
            enemies.push({
                kind: eTypes[(i + g) % eTypes.length],
                x: (rx + (g - 1) * 2) * 16,
                y: (ry + (g % 2 === 0 ? 2 : -2)) * 16,
                level: 1 + Math.floor(dist / 9)
            });
        }
        structures.push({ type: 'ruin', name: ruinNames[i], x: rx, y: ry });
        if (i < 2) carveRoad(vx, vy + 3, rx, ry + 4);
    }

    // 4. Dungeon Entrances (3 caves carved into rock mounds)
    const dungeonNames = ['Crypt of Echoes', 'Obsidian Vault', 'Lich King\'s Catacombs'];
    for (let i = 0; i < 3; i++) {
        const ang = (i * (Math.PI * 2 / 3)) + 0.9 + rng() * 0.3;
        const dist = 20 + rng() * 6;
        const dx = Math.max(7, Math.min(W - 8, Math.round(vx + Math.cos(ang) * dist)));
        const dy = Math.max(7, Math.min(H - 8, Math.round(vy + Math.sin(ang) * dist)));

        clearRect(dx, dy, 3, 3, T_DIRT);
        // Mountain mound around cave entrance
        for (let mx = dx - 2; mx <= dx + 2; mx++) {
            setT(mx, dy - 2, T_MOUNTAIN);
            setT(mx, dy - 1, T_MOUNTAIN);
        }
        setT(dx - 2, dy, T_MOUNTAIN);
        setT(dx + 2, dy, T_MOUNTAIN);
        setT(dx, dy - 1, T_CAVE); // Walkable entrance trigger!
        setT(dx + 2, dy + 2, T_SIGN);

        const dSeed = Math.floor(rng() * 999999);
        dungeons.push({
            id: i,
            name: dungeonNames[i],
            x: dx,
            y: dy - 1,
            returnX: dx * 16,
            returnY: (dy + 1) * 16,
            level: i + 1,
            seed: dSeed,
            cleared: false
        });
        structures.push({ type: 'dungeon', name: dungeonNames[i], x: dx, y: dy - 1 });
        carveRoad(vx, vy + 3, dx, dy + 1);
    }

    // 5. Wild roaming enemies & scattered bushes/chests
    const wildKinds = ['slime', 'goblin', 'bat', 'fireslime', 'skeleton'];
    for (let i = 0; i < 38; i++) {
        const ex = 4 + Math.floor(rng() * (W - 8));
        const ey = 4 + Math.floor(rng() * (H - 8));
        const t = getT(ex, ey);
        if (isSolidTile(t)) continue;
        // Keep starting village safe!
        if (Math.hypot(ex - vx, ey - vy) < 9 || Math.hypot(ex - ovx, ey - ovy) < 8) continue;
        const dist = Math.hypot(ex - vx, ey - vy);
        enemies.push({
            kind: wildKinds[Math.floor(rng() * wildKinds.length)],
            x: ex * 16,
            y: ey * 16,
            level: Math.max(1, Math.floor(dist / 8))
        });
    }

    return {
        kind: 'overworld',
        seed,
        w: W,
        h: H,
        tiles,
        spawnX: vx * 16,
        spawnY: (vy + 1) * 16,
        structures,
        npcs,
        enemies,
        dungeons,
        chests
    };
}

// Procedural Multi-Room Dungeon Generator
export function generateDungeon(dungeonInfo) {
    const rng = createRng(dungeonInfo.seed);
    const W = 46, H = 46;
    const tiles = new Uint8Array(W * H).fill(D_VOID);
    const setT = (x, y, v) => { if (x >= 0 && y >= 0 && x < W && y < H) tiles[y * W + x] = v; };
    const getT = (x, y) => (x >= 0 && y >= 0 && x < W && y < H) ? tiles[y * W + x] : D_VOID;

    const rooms = [];
    for (let attempt = 0; attempt < 45 && rooms.length < 8; attempt++) {
        const rw = 6 + Math.floor(rng() * 5);
        const rh = 6 + Math.floor(rng() * 4);
        const rx = 3 + Math.floor(rng() * (W - rw - 6));
        const ry = 3 + Math.floor(rng() * (H - rh - 6));
        const overlaps = rooms.some(r =>
            rx < r.x + r.w + 2 && rx + rw + 2 > r.x &&
            ry < r.y + r.h + 2 && ry + rh + 2 > r.y
        );
        if (overlaps) continue;
        rooms.push({
            x: rx, y: ry, w: rw, h: rh,
            cx: Math.floor(rx + rw / 2),
            cy: Math.floor(ry + rh / 2)
        });
        for (let y = ry; y < ry + rh; y++) {
            for (let x = rx; x < rx + rw; x++) {
                setT(x, y, rng() < 0.14 ? D_CRACKED : D_FLOOR);
            }
        }
    }

    // Connect rooms with 2-tile wide stone corridors
    for (let i = 1; i < rooms.length; i++) {
        const a = rooms[i - 1], b = rooms[i];
        let x = a.cx, y = a.cy;
        while (x !== b.cx) {
            setT(x, y, D_FLOOR); setT(x, y + 1, D_FLOOR);
            x += Math.sign(b.cx - x);
        }
        while (y !== b.cy) {
            setT(x, y, D_FLOOR); setT(x + 1, y, D_FLOOR);
            y += Math.sign(b.cy - y);
        }
    }

    // Surround floor with dungeon brick walls + wall torches
    for (let y = 1; y < H - 1; y++) {
        for (let x = 1; x < W - 1; x++) {
            if (getT(x, y) !== D_VOID) continue;
            let adjFloor = false;
            for (let dy = -1; dy <= 1; dy++) {
                for (let dx = -1; dx <= 1; dx++) {
                    const nt = getT(x + dx, y + dy);
                    if (nt === D_FLOOR || nt === D_CRACKED) adjFloor = true;
                }
            }
            if (adjFloor) {
                const belowIsFloor = (getT(x, y + 1) === D_FLOOR || getT(x, y + 1) === D_CRACKED);
                setT(x, y, (belowIsFloor && (x % 4 === 0)) ? D_TORCH : D_WALL);
            }
        }
    }

    const startRoom = rooms[0];
    const bossRoom = rooms[rooms.length - 1];
    const enemies = [];
    const chests = [];

    // Stairs back to Overworld in Start Room
    setT(startRoom.cx, startRoom.cy - 1, D_STAIRS);

    // Populate middle rooms with enemies, traps, statues, and chests
    const dKinds = ['skeleton', 'bat', 'knight', 'fireslime', 'goblin'];
    for (let i = 1; i < rooms.length - 1; i++) {
        const r = rooms[i];
        // Decorative statues or spike traps
        if (r.w >= 7 && r.h >= 7) {
            setT(r.x + 1, r.y + 1, D_STATUE);
            setT(r.x + r.w - 2, r.y + 1, D_STATUE);
        }
        if (rng() < 0.5) setT(r.cx, r.cy, D_SPIKES);

        // Treasure chest in every other room
        if (i % 2 === 1) {
            setT(r.cx, r.y + 1, D_CHEST);
            chests.push({ x: r.cx, y: r.y + 1, tier: dungeonInfo.level + 1, opened: false });
        }

        const count = 2 + Math.floor(rng() * 3);
        for (let e = 0; e < count; e++) {
            const ex = r.x + 1 + Math.floor(rng() * (r.w - 2));
            const ey = r.y + 1 + Math.floor(rng() * (r.h - 2));
            if (!isSolidTile(getT(ex, ey))) {
                enemies.push({
                    kind: dKinds[Math.floor(rng() * dKinds.length)],
                    x: ex * 16,
                    y: ey * 16,
                    level: dungeonInfo.level + 1
                });
            }
        }
    }

    // Boss Room: Dread Lich Boss + Guaranteed Epic/Legendary Boss Chest!
    setT(bossRoom.cx, bossRoom.y + 1, D_CHEST);
    chests.push({ x: bossRoom.cx, y: bossRoom.y + 1, tier: dungeonInfo.level + 3, isBossChest: true, opened: false });
    enemies.push({
        kind: 'boss',
        x: bossRoom.cx * 16,
        y: bossRoom.cy * 16,
        level: dungeonInfo.level + 2
    });

    return {
        kind: 'dungeon',
        dungeonInfo,
        name: dungeonInfo.name,
        w: W,
        h: H,
        tiles,
        spawnX: startRoom.cx * 16,
        spawnY: (startRoom.cy + 1) * 16,
        npcs: [],
        enemies,
        chests,
        rooms
    };
}
