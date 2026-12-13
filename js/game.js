// MythOfCelda — Core Action-RPG Game Engine
import { AudioManager } from './audio.js';
import { SpriteAtlas, OW, DG, HERO, ENEMY, ITEM, EXTRA } from './sprites.js';
import { generateLoot, createStarterWeapon, createStarterShield, RARITIES } from './loot.js';
import { SKILL_TREE, xpForLevel, canUnlockSkill, computeSkillBonuses } from './skills.js';
import { createQuestForNpc, generateMerchantStock, getNpcGreeting } from './quests_npcs.js';
import {
    generateOverworld, generateDungeon, isSolidTile,
    T_GRASS, T_FLOWERS, T_DIRT, T_COBBLE, T_WATER, T_BRIDGE, T_TREE, T_MOUNTAIN,
    T_CAVE, T_CASTLE, T_BUSH, T_SIGN, T_CHEST, T_CHEST_OPEN, T_HOUSE_ROOF, T_HOUSE_WALL,
    T_RUIN_FLOOR, T_RUIN_PILLAR, T_FOUNTAIN,
    D_VOID, D_FLOOR, D_CRACKED, D_WALL, D_TORCH, D_GATE, D_BOSS_DOOR, D_STAIRS,
    D_PLATE, D_SPIKES, D_STATUE, D_CHEST, D_CHEST_OPEN
} from './worldgen.js';

const CANVAS_W = 256;
const CANVAS_H = 224;
const TILE = 16;

const ENEMY_TEMPLATES = {
    slime:     { name: 'Green Slime',  hp: 12, dmg: 2, spd: 26, xp: 10, rubies: 3,  s1: ENEMY.SLIME1,     s2: ENEMY.SLIME2,     sheet: 'enemies' },
    fireslime: { name: 'Fire Slime',   hp: 18, dmg: 3, spd: 32, xp: 16, rubies: 6,  s1: ENEMY.FIRESLIME1, s2: ENEMY.FIRESLIME2, sheet: 'enemies' },
    bat:       { name: 'Cave Bat',     hp: 10, dmg: 2, spd: 46, xp: 12, rubies: 4,  s1: ENEMY.BAT1,       s2: ENEMY.BAT2,       sheet: 'enemies' },
    goblin:    { name: 'Goblin Scout', hp: 20, dmg: 3, spd: 38, xp: 18, rubies: 8,  s1: ENEMY.GOBLIN1,    s2: ENEMY.GOBLIN2,    sheet: 'enemies' },
    skeleton:  { name: 'Skeleton',     hp: 26, dmg: 4, spd: 34, xp: 24, rubies: 11, s1: ENEMY.SKELETON1,  s2: ENEMY.SKELETON2,  sheet: 'enemies' },
    knight:    { name: 'Dark Knight',  hp: 40, dmg: 6, spd: 30, xp: 40, rubies: 18, s1: ENEMY.KNIGHT1,    s2: ENEMY.KNIGHT2,    sheet: 'enemies' },
    boss:      { name: 'Dread Lich',   hp: 135,dmg: 7, spd: 34, xp: 140,rubies: 65, s1: EXTRA.BOSS1,      s2: EXTRA.BOSS2,      sheet: 'extra', isBoss: true }
};

class MythOfCeldaGame {
    constructor() {
        this.canvas = document.getElementById('game-canvas');
        this.ctx = this.canvas.getContext('2d');
        this.ctx.imageSmoothingEnabled = false;

        this.audio = new AudioManager();
        this.atlas = new SpriteAtlas();

        this.input = { up: false, down: false, left: false, right: false };
        this.paused = false;
        this.time = 0;
        this.lastFrame = performance.now();
        this.toastTimer = 0;
        this.activeMenuTab = 'gear';
        this.activeShopTab = 'buy';
        this.currentNpc = null;
        this.dungeonCache = {};

        this.initNewWorld();
        this.bindInputs();
        this.bindUi();

        this.atlas.loadAll().then(() => {
            this.updateHud();
            this.showToast('Welcome to Oakhaven! Talk to NPCs (A) or explore!');
            requestAnimationFrame((t) => this.loop(t));
        });
    }

    initNewWorld(seed = Math.floor(Math.random() * 999999)) {
        this.overworld = generateOverworld(seed);
        this.dungeonCache = {};
        this.map = this.overworld;

        this.player = {
            x: this.overworld.spawnX,
            y: this.overworld.spawnY,
            dir: 'down',
            hp: 16,
            maxHp: 16,
            level: 1,
            xp: 0,
            skillPoints: 1, // Start with 1 SP so players can try the Skill Tree early!
            skills: {},
            rubies: 25,
            potions: 2,
            keys: 1,
            weapon: createStarterWeapon(),
            shield: createStarterShield(),
            bag: [],
            atkTimer: 0,
            atkCooldown: 0,
            novaCooldown: 0,
            invulnTimer: 0,
            hitCounter: 0,
            speedBurstTimer: 0,
            walkFrame: 0,
            walkTimer: 0
        };

        this.quests = [];
        this.merchantStocks = {};
        this.entities = this.spawnMapEntities(this.overworld);
        this.drops = [];
        this.projectiles = [];
        this.particles = [];
        this.floatingTexts = [];
        this.recalcPlayerStats(true);
        this.updateHud();
    }

    spawnMapEntities(mapData) {
        return mapData.enemies.map((e, idx) => {
            const tpl = ENEMY_TEMPLATES[e.kind] || ENEMY_TEMPLATES.slime;
            const scale = 1 + (e.level - 1) * 0.28;
            return {
                id: `${mapData.kind}_e_${idx}_${Math.random()}`,
                kind: e.kind,
                name: tpl.name,
                sheet: tpl.sheet,
                s1: tpl.s1,
                s2: tpl.s2,
                isBoss: !!tpl.isBoss,
                level: e.level,
                x: e.x,
                y: e.y,
                vx: 0,
                vy: 0,
                hp: Math.round(tpl.hp * scale),
                maxHp: Math.round(tpl.hp * scale),
                dmg: Math.max(1, Math.round(tpl.dmg * scale)),
                spd: tpl.spd,
                xp: Math.round(tpl.xp * scale),
                rubies: Math.round(tpl.rubies * scale),
                hurtTimer: 0,
                chillTimer: 0,
                aiTimer: Math.random() * 1.5,
                shootTimer: 1.5 + Math.random(),
                wanderX: 0,
                wanderY: 0
            };
        });
    }

    recalcPlayerStats(healDelta = false) {
        const sb = computeSkillBonuses(this.player.skills);
        const shieldHp = this.player.shield ? this.player.shield.hpBonus : 0;
        const newMax = 14 + (this.player.level - 1) * 2 + shieldHp + sb.maxHpBonus;
        const diff = newMax - this.player.maxHp;
        this.player.maxHp = newMax;
        if (healDelta && diff > 0) this.player.hp = Math.min(this.player.maxHp, this.player.hp + diff);
        this.player.hp = Math.min(this.player.hp, this.player.maxHp);
    }

    getSkillBonuses() {
        return computeSkillBonuses(this.player.skills);
    }

    hasQuirk(item, quirkId) {
        return item && item.quirks && item.quirks.some(q => q.id === quirkId);
    }

    // =========================================================================
    // INPUTS (Multi-Touch Game Boy D-Pad + Buttons + Keyboard)
    // =========================================================================
    bindInputs() {
        const unlock = () => this.audio.unlock();
        window.addEventListener('pointerdown', unlock, { passive: true });
        window.addEventListener('keydown', unlock, { passive: true });

        // Smooth touch-sliding D-Pad
        const dpad = document.getElementById('dpad');
        const setDpadFromPoint = (clientX, clientY) => {
            const rect = dpad.getBoundingClientRect();
            const cx = rect.left + rect.width / 2;
            const cy = rect.top + rect.height / 2;
            const dx = clientX - cx;
            const dy = clientY - cy;
            this.input.up = this.input.down = this.input.left = this.input.right = false;
            if (Math.hypot(dx, dy) > 10) {
                if (Math.abs(dx) > Math.abs(dy) * 0.55) {
                    if (dx < 0) this.input.left = true;
                    else this.input.right = true;
                }
                if (Math.abs(dy) > Math.abs(dx) * 0.55) {
                    if (dy < 0) this.input.up = true;
                    else this.input.down = true;
                }
            }
            this.syncDpadVisuals();
        };

        let dpadPointerId = null;
        dpad.addEventListener('pointerdown', (e) => {
            e.preventDefault();
            dpadPointerId = e.pointerId;
            dpad.setPointerCapture(e.pointerId);
            setDpadFromPoint(e.clientX, e.clientY);
        });
        dpad.addEventListener('pointermove', (e) => {
            if (e.pointerId === dpadPointerId) {
                e.preventDefault();
                setDpadFromPoint(e.clientX, e.clientY);
            }
        });
        const releaseDpad = (e) => {
            if (e.pointerId === dpadPointerId) {
                dpadPointerId = null;
                this.input.up = this.input.down = this.input.left = this.input.right = false;
                this.syncDpadVisuals();
            }
        };
        dpad.addEventListener('pointerup', releaseDpad);
        dpad.addEventListener('pointercancel', releaseDpad);

        // A, B, START, SELECT buttons
        const bindBtn = (id, fn) => {
            const el = document.getElementById(id);
            el.addEventListener('pointerdown', (e) => {
                e.preventDefault();
                el.classList.add('active');
                fn();
            });
            const up = () => el.classList.remove('active');
            el.addEventListener('pointerup', up);
            el.addEventListener('pointercancel', up);
            el.addEventListener('pointerleave', up);
        };

        bindBtn('btn-a', () => this.pressA());
        bindBtn('btn-b', () => this.pressB());
        bindBtn('btn-select', () => this.usePotion());
        bindBtn('btn-start', () => this.toggleMenu());

        // Keyboard controls
        window.addEventListener('keydown', (e) => {
            if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
                e.preventDefault();
            }
            if (e.code === 'ArrowUp' || e.code === 'KeyW') this.input.up = true;
            if (e.code === 'ArrowDown' || e.code === 'KeyS') this.input.down = true;
            if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.input.left = true;
            if (e.code === 'ArrowRight' || e.code === 'KeyD') this.input.right = true;
            if (e.code === 'Space' || e.code === 'KeyJ') this.pressA();
            if (e.code === 'KeyK' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') this.pressB();
            if (e.code === 'KeyQ') this.usePotion();
            if (e.code === 'Enter' || e.code === 'KeyI' || e.code === 'Escape') this.toggleMenu();
            this.syncDpadVisuals();
        });
        window.addEventListener('keyup', (e) => {
            if (e.code === 'ArrowUp' || e.code === 'KeyW') this.input.up = false;
            if (e.code === 'ArrowDown' || e.code === 'KeyS') this.input.down = false;
            if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.input.left = false;
            if (e.code === 'ArrowRight' || e.code === 'KeyD') this.input.right = false;
            this.syncDpadVisuals();
        });
    }

    syncDpadVisuals() {
        document.querySelectorAll('.dpad-btn').forEach(btn => {
            const dir = btn.dataset.dir;
            btn.classList.toggle('active', !!this.input[dir]);
        });
    }

    bindUi() {
        document.getElementById('btn-mute').addEventListener('click', () => {
            const muted = this.audio.toggleMute();
            document.getElementById('btn-mute').textContent = muted ? '🔇' : '🔊';
        });

        document.querySelectorAll('.close-x').forEach(btn => {
            btn.addEventListener('click', () => this.closeAllModals());
        });

        document.querySelectorAll('[data-menutab]').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('[data-menutab]').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.activeMenuTab = btn.dataset.menutab;
                this.renderMenuTab();
            });
        });

        document.querySelectorAll('[data-shoptab]').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('[data-shoptab]').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.activeShopTab = btn.dataset.shoptab;
                this.renderShop();
            });
        });
    }

    closeAllModals() {
        ['modal-dialogue', 'modal-shop', 'modal-loot', 'modal-menu'].forEach(id => {
            document.getElementById(id).classList.add('hidden');
        });
        this.paused = false;
    }

    // =========================================================================
    // ACTIONS (A = Interact / Attack, B = Arcane Burst, SELECT = Potion)
    // =========================================================================
    getFacingPoint(dist = 14) {
        const cx = this.player.x + 8;
        const cy = this.player.y + 8;
        if (this.player.dir === 'up') return { x: cx, y: cy - dist };
        if (this.player.dir === 'down') return { x: cx, y: cy + dist };
        if (this.player.dir === 'left') return { x: cx - dist, y: cy };
        return { x: cx + dist, y: cy };
    }

    findNearbyInteractable() {
        const px = this.player.x + 8, py = this.player.y + 8;
        // 1. NPCs
        for (const npc of (this.map.npcs || [])) {
            if (Math.hypot((npc.x + 8) - px, (npc.y + 8) - py) < 22) {
                return { kind: 'npc', data: npc };
            }
        }
        // 2. Tile in front or adjacent (Chest, Fountain, Sign)
        const fp = this.getFacingPoint(13);
        const tx = Math.floor(fp.x / TILE);
        const ty = Math.floor(fp.y / TILE);
        const t = this.getTile(tx, ty);
        if (t === T_CHEST || t === D_CHEST) return { kind: 'chest', tx, ty };
        if (t === T_FOUNTAIN) return { kind: 'fountain', tx, ty };
        if (t === T_SIGN) return { kind: 'sign', tx, ty };
        return null;
    }

    pressA() {
        if (this.paused) {
            // If dialogue is open with no special choices, close it
            if (!document.getElementById('modal-loot').classList.contains('hidden')) {
                this.closeAllModals();
            }
            return;
        }
        const inter = this.findNearbyInteractable();
        if (inter) {
            if (inter.kind === 'npc') { this.openDialogue(inter.data); return; }
            if (inter.kind === 'chest') { this.openChest(inter.tx, inter.ty); return; }
            if (inter.kind === 'fountain') {
                this.player.hp = this.player.maxHp;
                this.audio.play('heart');
                this.spawnBurst(this.player.x + 8, this.player.y + 8, '#70c1e8', 12);
                this.showToast('The village spring restores your health!');
                this.updateHud();
                return;
            }
            if (inter.kind === 'sign') {
                this.showToast('Signpost: Follow roads to Ancient Ruins & Dark Dungeons!');
                return;
            }
        }
        this.performAttack();
    }

    pressB() {
        if (this.paused) return;
        if (this.player.novaCooldown > 0) return;
        const sb = this.getSkillBonuses();
        const cd = Math.max(1.2, 3.2 * (1 - sb.novaRank * 0.2));
        this.player.novaCooldown = cd;
        this.audio.play('magic');

        const cx = this.player.x + 8, cy = this.player.y + 8;
        const radius = 38 + sb.novaRank * 10;
        const dmg = Math.round((6 + this.player.level * 2 + sb.novaRank * 5) * sb.dmgMult);

        this.spawnBurst(cx, cy, '#c471ff', 18);
        for (const e of this.entities) {
            const d = Math.hypot((e.x + 8) - cx, (e.y + 8) - cy);
            if (d <= radius) {
                this.damageEnemy(e, dmg, false, Math.atan2(e.y - this.player.y, e.x - this.player.x), 95);
            }
        }
        // Also cut nearby bushes!
        for (let dy = -2; dy <= 2; dy++) {
            for (let dx = -2; dx <= 2; dx++) {
                const bx = Math.floor(cx / TILE) + dx;
                const by = Math.floor(cy / TILE) + dy;
                if (this.getTile(bx, by) === T_BUSH) this.cutBush(bx, by);
            }
        }
    }

    usePotion() {
        if (this.player.potions <= 0) {
            this.showToast('No potions left! Buy more at a village merchant.');
            return;
        }
        if (this.player.hp >= this.player.maxHp) {
            this.showToast('Health is already full!');
            return;
        }
        this.player.potions--;
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + 12);
        this.audio.play('heart');
        this.addFloatText(this.player.x + 8, this.player.y, '+12 HP', '#5ee370');
        this.spawnBurst(this.player.x + 8, this.player.y + 8, '#ff6b6b', 10);
        this.updateHud();
    }

    performAttack() {
        if (this.player.atkCooldown > 0) return;
        const w = this.player.weapon;
        const sb = this.getSkillBonuses();

        this.player.atkTimer = 0.16;
        this.player.atkCooldown = Math.max(0.14, 0.34 / (w.speed * sb.atkSpeedMult));
        this.audio.play('sword');

        // Glass Cannon quirk: drains 1 HP if > 1 HP
        if (this.hasQuirk(w, 'cursed') && this.player.hp > 1) {
            this.player.hp -= 1;
            this.addFloatText(this.player.x + 8, this.player.y - 2, '-1 Cursed', '#c471ff');
            this.updateHud();
        }

        const angle = this.dirToAngle(this.player.dir);
        const fp = this.getFacingPoint(w.range * 0.65);

        // Cut bushes in front
        const btx = Math.floor(fp.x / TILE), bty = Math.floor(fp.y / TILE);
        if (this.getTile(btx, bty) === T_BUSH) this.cutBush(btx, bty);

        // Melee hitbox
        if (w.style !== 'ranged') {
            for (const e of this.entities) {
                const dist = Math.hypot((e.x + 8) - fp.x, (e.y + 8) - fp.y);
                if (dist <= w.range) {
                    this.applyWeaponHit(e, angle);
                }
            }
        }

        // Projectiles from Ranged/Hybrid weapons, Triple Bolt, Ricochet, or Hero Beam skill
        const firesBolt = (w.style === 'ranged' || w.style === 'hybrid' || sb.heroBeam ||
            this.hasQuirk(w, 'splitshot') || this.hasQuirk(w, 'boomerang'));
        if (firesBolt) {
            const angles = this.hasQuirk(w, 'splitshot') ? [angle - 0.28, angle, angle + 0.28] : [angle];
            const bounces = this.hasQuirk(w, 'boomerang') ? 3 : 0;
            for (const a of angles) {
                this.projectiles.push({
                    fromPlayer: true,
                    x: this.player.x + 8,
                    y: this.player.y + 8,
                    vx: Math.cos(a) * 145,
                    vy: Math.sin(a) * 145,
                    life: 0.95,
                    bounces,
                    color: w.rarity.color
                });
            }
        }
    }

    applyWeaponHit(enemy, angle) {
        const w = this.player.weapon;
        const sb = this.getSkillBonuses();
        let dmg = w.damage * sb.dmgMult;

        // Berserker quirk
        if (this.hasQuirk(w, 'berserk') && this.player.hp < this.player.maxHp * 0.5) {
            dmg *= 1.6;
        }
        const critChance = (w.crit + sb.critBonus) / 100;
        const isCrit = Math.random() < critChance;
        if (isCrit) dmg *= 2.0;
        dmg = Math.max(1, Math.round(dmg));

        const kb = this.hasQuirk(w, 'knockback') ? 140 : 62;
        this.damageEnemy(enemy, dmg, isCrit, angle, kb);

        // Vampiric quirk
        this.player.hitCounter++;
        if (this.hasQuirk(w, 'vampiric') && (this.player.hitCounter % 3 === 0)) {
            this.player.hp = Math.min(this.player.maxHp, this.player.hp + 1);
            this.addFloatText(this.player.x + 8, this.player.y, '+1', '#5ee370');
            this.updateHud();
        }
        // Frostbite quirk
        if (this.hasQuirk(w, 'frost')) {
            enemy.chillTimer = 2.6;
            this.spawnBurst(enemy.x + 8, enemy.y + 8, '#70c1e8', 5);
        }
        // Ruby Pinata quirk
        if (this.hasQuirk(w, 'greedy') && Math.random() < 0.45) {
            this.spawnRubyDrop(enemy.x + 8, enemy.y + 8, 1);
        }
        // Explosive quirk
        if (this.hasQuirk(w, 'explosive')) {
            this.spawnBurst(enemy.x + 8, enemy.y + 8, '#ff6b35', 12);
            for (const other of this.entities) {
                if (other !== enemy && Math.hypot(other.x - enemy.x, other.y - enemy.y) < 32) {
                    this.damageEnemy(other, Math.max(1, Math.round(dmg * 0.55)), false, angle, 50);
                }
            }
        }
        // Chain Zap quirk or Stormcaller skill
        if (this.hasQuirk(w, 'chain') || (sb.stormcaller && Math.random() < 0.35)) {
            const target = this.entities.find(o => o !== enemy && o.hp > 0 && Math.hypot(o.x - enemy.x, o.y - enemy.y) < 58);
            if (target) {
                this.spawnBurst(target.x + 8, target.y + 8, '#ffd166', 8);
                this.damageEnemy(target, Math.max(1, Math.round(dmg * 0.65)), false, angle, 25);
            }
        }
    }

    damageEnemy(enemy, dmg, isCrit, angle, knockback) {
        if (enemy.hp <= 0) return;
        enemy.hp -= dmg;
        enemy.hurtTimer = 0.16;
        enemy.vx += Math.cos(angle) * knockback;
        enemy.vy += Math.sin(angle) * knockback;
        this.audio.play('hit');
        this.addFloatText(enemy.x + 8, enemy.y, isCrit ? `${dmg}!` : `${dmg}`, isCrit ? '#ffae2b' : '#fff');
        this.spawnBurst(enemy.x + 8, enemy.y + 8, isCrit ? '#ffae2b' : '#f4f1de', 6);

        if (enemy.hp <= 0) {
            this.onEnemyKilled(enemy);
        }
    }

    onEnemyKilled(enemy) {
        const sb = this.getSkillBonuses();
        this.gainXp(enemy.xp);

        // Second Wind skill
        if (sb.secondWind) {
            this.player.hp = Math.min(this.player.maxHp, this.player.hp + 2);
            this.player.speedBurstTimer = 1.6;
        }

        // Ruby drops
        const rubyTotal = Math.max(1, Math.round(enemy.rubies * sb.rubyMult));
        this.spawnRubyDrop(enemy.x + 8, enemy.y + 8, rubyTotal);

        // Heart drop chance
        if (Math.random() < 0.25) {
            this.drops.push({ kind: 'heart', x: enemy.x + 4, y: enemy.y + 8, value: 4, bob: Math.random() * 6 });
        }

        // Borderlands Loot Drop!
        const dropChance = enemy.isBoss ? 1.0 : 0.32;
        if (Math.random() < dropChance) {
            const minRar = enemy.isBoss ? 3 : 0;
            const item = generateLoot(Math.max(this.player.level, enemy.level), sb.luckBonus, null, minRar);
            this.drops.push({ kind: 'loot', x: enemy.x + 8, y: enemy.y + 8, item, bob: Math.random() * 6 });
        }

        // Quest progress
        this.advanceQuests('kill_any', 1);
        if (enemy.isBoss) {
            this.advanceQuests('kill_boss', 1);
            if (this.map.dungeonInfo) this.map.dungeonInfo.cleared = true;
            this.audio.play('chest');
            this.showToast(`BOSS DEFEATED! Grab the Legendary loot!`);
        }

        this.entities = this.entities.filter(e => e !== enemy);
        this.updateHud();
    }

    cutBush(tx, ty) {
        this.setTile(tx, ty, T_GRASS);
        this.spawnBurst(tx * TILE + 8, ty * TILE + 8, '#7bc950', 7);
        const r = Math.random();
        if (r < 0.35) this.spawnRubyDrop(tx * TILE + 8, ty * TILE + 8, r < 0.08 ? 5 : 1);
        else if (r < 0.48) this.drops.push({ kind: 'heart', x: tx * TILE + 8, y: ty * TILE + 8, value: 2, bob: 0 });
    }

    openChest(tx, ty) {
        const isDg = this.map.kind === 'dungeon';
        this.setTile(tx, ty, isDg ? D_CHEST_OPEN : T_CHEST_OPEN);
        this.audio.play('chest');
        this.spawnBurst(tx * TILE + 8, ty * TILE + 8, '#f2cc38', 16);

        const chestMeta = (this.map.chests || []).find(c => c.x === tx && c.y === ty);
        const sb = this.getSkillBonuses();
        const minRar = (chestMeta && chestMeta.isBossChest) ? 3 : 1;
        const item = generateLoot(this.player.level + (chestMeta ? chestMeta.tier - 1 : 0), sb.luckBonus + 0.4, null, minRar);
        const bonusRubies = Math.round((12 + this.player.level * 6) * sb.rubyMult);
        this.player.rubies += bonusRubies;
        this.player.bag.push(item);

        this.advanceQuests('open_chest', 1);
        this.updateHud();
        this.openLootCard(item, `Found in Chest (+${bonusRubies} Rubies)!`);
    }

    spawnRubyDrop(x, y, totalVal) {
        let rem = totalVal;
        while (rem > 0) {
            let v = 1;
            if (rem >= 50) v = 50;
            else if (rem >= 20) v = 20;
            else if (rem >= 5) v = 5;
            rem -= v;
            this.drops.push({
                kind: 'ruby',
                x: x + (Math.random() - 0.5) * 12,
                y: y + (Math.random() - 0.5) * 12,
                value: v,
                bob: Math.random() * 6
            });
        }
    }

    gainXp(amount) {
        this.player.xp += amount;
        while (this.player.xp >= xpForLevel(this.player.level)) {
            this.player.xp -= xpForLevel(this.player.level);
            this.player.level++;
            this.player.skillPoints++;
            this.recalcPlayerStats(false);
            this.player.hp = this.player.maxHp;
            this.audio.play('levelup');
            this.spawnBurst(this.player.x + 8, this.player.y + 8, '#f2cc38', 20);
            this.showToast(`LEVEL UP! Lv.${this.player.level} (+1 Skill Point — Press START!)`);
        }
        this.updateHud();
    }

    advanceQuests(type, amount) {
        for (const q of this.quests) {
            if (!q.completed && q.type === type) {
                q.progress = Math.min(q.target, q.progress + amount);
                if (q.progress >= q.target) {
                    q.completed = true;
                    this.showToast(`Quest Complete: "${q.title}"! Return to ${q.giver}!`);
                }
            }
        }
    }

    // =========================================================================
    // DIALOGUE, QUESTS, SHOP & BORDERLANDS LOOT CARD UI
    // =========================================================================
    openDialogue(npc) {
        this.paused = true;
        this.currentNpc = npc;
        document.getElementById('dlg-name').textContent = npc.name;
        document.getElementById('dlg-role').textContent = npc.role.toUpperCase();
        document.getElementById('dlg-text').textContent = getNpcGreeting(npc, this.quests);

        const actions = document.getElementById('dlg-actions');
        actions.innerHTML = '';

        const myQuest = this.quests.find(q => q.giver === npc.name && !q.turnedIn);
        if (myQuest && myQuest.completed) {
            const btn = this.makeBtn('Claim Quest Reward!', 'action-btn gold', () => {
                myQuest.turnedIn = true;
                this.player.rubies += myQuest.rewardRubies;
                this.gainXp(myQuest.rewardXp);
                const rewardItem = generateLoot(this.player.level, this.getSkillBonuses().luckBonus + 0.5, null, myQuest.rewardLootMinRarity);
                this.player.bag.push(rewardItem);
                this.audio.play('chest');
                this.closeAllModals();
                this.openLootCard(rewardItem, `Quest Reward (+${myQuest.rewardRubies} Rubies, +${myQuest.rewardXp} XP)!`);
            });
            actions.appendChild(btn);
        } else if (!myQuest) {
            const btn = this.makeBtn('Accept Quest', 'action-btn', () => {
                const q = createQuestForNpc(npc, this.player.level, this.overworld);
                this.quests.push(q);
                this.audio.play('gem');
                this.closeAllModals();
                this.showToast(`Accepted: ${q.title} — ${q.desc}`);
            });
            actions.appendChild(btn);
        }

        if (npc.role === 'merchant' || npc.role === 'smith') {
            actions.appendChild(this.makeBtn(npc.role === 'smith' ? 'Forge / Trade' : 'Trade Rubies', 'action-btn gold', () => {
                document.getElementById('modal-dialogue').classList.add('hidden');
                this.openShop(npc);
            }));
        }

        actions.appendChild(this.makeBtn('Leave', 'action-btn secondary', () => this.closeAllModals()));
        document.getElementById('modal-dialogue').classList.remove('hidden');
    }

    openShop(npc) {
        this.paused = true;
        this.currentNpc = npc;
        if (!this.merchantStocks[npc.id]) {
            this.merchantStocks[npc.id] = generateMerchantStock(this.player.level, this.getSkillBonuses().luckBonus);
        }
        document.getElementById('shop-title').textContent = `${npc.name}'s Shop`;
        document.getElementById('modal-shop').classList.remove('hidden');
        this.renderShop();
    }

    renderShop() {
        document.getElementById('shop-ruby-count').textContent = this.player.rubies;
        const box = document.getElementById('shop-content');
        box.innerHTML = '';
        const stock = this.merchantStocks[this.currentNpc.id];

        if (this.activeShopTab === 'buy') {
            for (const c of stock.consumables) {
                const row = document.createElement('div');
                row.className = 'item-row';
                row.innerHTML = `<div class="item-row-info"><div class="item-row-name">${c.name}</div><div class="item-row-sub">${c.desc}</div></div>`;
                const btn = this.makeBtn(`💎 ${c.price}`, 'action-btn gold', () => {
                    if (this.player.rubies < c.price) { this.showToast('Not enough Rubies!'); return; }
                    this.player.rubies -= c.price;
                    this.audio.play('gem');
                    if (c.id === 'potion_red') { this.player.potions++; this.showToast('Bought Crimson Potion!'); }
                    else if (c.id === 'key') { this.player.keys++; this.showToast('Bought Dungeon Key!'); }
                    else if (c.id === 'mystery') {
                        const loot = generateLoot(this.player.level, this.getSkillBonuses().luckBonus + 0.8, null, 2);
                        this.player.bag.push(loot);
                        this.closeAllModals();
                        this.openLootCard(loot, 'Chaos Chest Forged!');
                        this.updateHud();
                        return;
                    }
                    this.updateHud();
                    this.renderShop();
                });
                row.appendChild(btn);
                box.appendChild(row);
            }

            stock.gear.forEach((item, idx) => {
                const price = Math.max(20, Math.round(item.value * 1.4));
                const row = document.createElement('div');
                row.className = 'item-row';
                row.style.borderLeftColor = item.rarity.color;
                const quirkText = item.quirks.map(q => q.label).join(', ') || 'No quirks';
                row.innerHTML = `<div class="item-row-info">
                    <div class="item-row-name" style="color:${item.rarity.color}">${item.name}</div>
                    <div class="item-row-sub">${item.slot === 'weapon' ? `DMG ${item.damage}` : `ARM ${item.armor} +${item.hpBonus}HP`} • ${quirkText}</div>
                </div>`;
                row.appendChild(this.makeBtn(`💎 ${price}`, 'action-btn', () => {
                    if (this.player.rubies < price) { this.showToast('Not enough Rubies!'); return; }
                    this.player.rubies -= price;
                    this.player.bag.push(item);
                    stock.gear.splice(idx, 1);
                    this.audio.play('chest');
                    this.updateHud();
                    this.openLootCard(item, 'Purchased!');
                }));
                box.appendChild(row);
            });
        } else {
            if (this.player.bag.length === 0) {
                box.innerHTML = '<div style="color:#8d99ae;padding:12px;text-align:center;">Your backpack is empty. Loot chests & foes!</div>';
                return;
            }
            this.player.bag.forEach((item, idx) => {
                const sellVal = Math.max(5, Math.round(item.value * 0.6));
                const row = document.createElement('div');
                row.className = 'item-row';
                row.style.borderLeftColor = item.rarity.color;
                row.innerHTML = `<div class="item-row-info">
                    <div class="item-row-name" style="color:${item.rarity.color}">${item.name}</div>
                    <div class="item-row-sub">${item.rarity.name} ${item.slot}</div>
                </div>`;
                row.appendChild(this.makeBtn(`Sell 💎${sellVal}`, 'action-btn gold', () => {
                    this.player.rubies += sellVal;
                    this.player.bag.splice(idx, 1);
                    this.audio.play('gem');
                    this.updateHud();
                    this.renderShop();
                }));
                box.appendChild(row);
            });
        }
    }

    openLootCard(item, headerText = 'LOOT INSPECT') {
        this.paused = true;
        const box = document.getElementById('loot-card-box');
        box.style.borderColor = item.rarity.color;
        const statsHtml = item.slot === 'weapon'
            ? `<span>⚔️ DMG: <b>${item.damage}</b></span><span>⚡ SPD: <b>${item.speed}</b></span><span>💥 CRIT: <b>${item.crit}%</b></span><span>💎 ${item.value}</span>`
            : `<span>🛡️ ARMOR: <b>${item.armor}</b></span><span>❤️ MAX HP: <b>+${item.hpBonus}</b></span><span>💎 ${item.value}</span>`;

        const quirksHtml = item.quirks.length > 0
            ? item.quirks.map(q => `<div class="quirk-pill"><strong>★ ${q.label}:</strong> ${q.desc}</div>`).join('')
            : `<div class="item-row-sub">Standard craftsmanship (no special quirks)</div>`;

        box.innerHTML = `
            <div class="loot-rarity-banner" style="color:${item.rarity.color}">${headerText} • ${item.rarity.name} Lv.${item.level}</div>
            <div class="loot-title" style="color:${item.rarity.color}">${item.name}</div>
            <div class="loot-stats">${statsHtml}</div>
            ${quirksHtml}
            ${item.flavor ? `<div class="loot-flavor">${item.flavor}</div>` : ''}
            <div class="dlg-actions" id="loot-card-actions"></div>
        `;

        const act = box.querySelector('#loot-card-actions');
        const isEquipped = (item === this.player.weapon || item === this.player.shield);
        if (!isEquipped) {
            act.appendChild(this.makeBtn('Equip Now', 'action-btn', () => {
                const idx = this.player.bag.indexOf(item);
                if (idx >= 0) this.player.bag.splice(idx, 1);
                if (item.slot === 'weapon') {
                    this.player.bag.push(this.player.weapon);
                    this.player.weapon = item;
                } else {
                    this.player.bag.push(this.player.shield);
                    this.player.shield = item;
                    this.recalcPlayerStats(true);
                }
                this.audio.play('unlock');
                this.closeAllModals();
                this.updateHud();
                this.showToast(`Equipped ${item.name}!`);
            }));
        }
        act.appendChild(this.makeBtn('Keep / Close', 'action-btn secondary', () => this.closeAllModals()));
        document.getElementById('modal-loot').classList.remove('hidden');
    }

    // =========================================================================
    // START MENU (Gear, Skill Tree, Quests, World Map)
    // =========================================================================
    toggleMenu() {
        const modal = document.getElementById('modal-menu');
        if (!modal.classList.contains('hidden')) {
            this.closeAllModals();
        } else {
            this.closeAllModals();
            this.paused = true;
            modal.classList.remove('hidden');
            this.renderMenuTab();
        }
    }

    renderMenuTab() {
        const box = document.getElementById('menu-content');
        box.innerHTML = '';

        if (this.activeMenuTab === 'gear') {
            const makeGearRow = (item, tag) => {
                const row = document.createElement('div');
                row.className = 'item-row';
                row.style.borderLeftColor = item.rarity.color;
                const qNames = item.quirks.map(q => `★${q.label}`).join(' ');
                row.innerHTML = `<div class="item-row-info">
                    <div class="item-row-name" style="color:${item.rarity.color}">[${tag}] ${item.name}</div>
                    <div class="item-row-sub">${item.slot === 'weapon' ? `DMG ${item.damage} • CRIT ${item.crit}%` : `ARM ${item.armor} • +${item.hpBonus} HP`} ${qNames}</div>
                </div>`;
                row.appendChild(this.makeBtn('View', 'action-btn secondary', () => this.openLootCard(item, tag)));
                return row;
            };
            box.appendChild(makeGearRow(this.player.weapon, 'WPN'));
            box.appendChild(makeGearRow(this.player.shield, 'SHD'));

            const lbl = document.createElement('div');
            lbl.className = 'skill-branch-title';
            lbl.textContent = `Backpack (${this.player.bag.length})`;
            box.appendChild(lbl);

            if (this.player.bag.length === 0) {
                const empty = document.createElement('div');
                empty.className = 'item-row-sub';
                empty.textContent = 'Defeat enemies & open chests for quirky Borderlands-style loot!';
                box.appendChild(empty);
            } else {
                this.player.bag.forEach(item => box.appendChild(makeGearRow(item, item.slot === 'weapon' ? 'BAG-W' : 'BAG-S')));
            }
        } else if (this.activeMenuTab === 'skills') {
            const hdr = document.createElement('div');
            hdr.innerHTML = `<b>Skill Points Available: <span style="color:#f2cc38">${this.player.skillPoints}</span></b>`;
            box.appendChild(hdr);

            for (const branch of ['Blade', 'Arcane', 'Vitality']) {
                const bt = document.createElement('div');
                bt.className = 'skill-branch-title';
                bt.textContent = `${branch} Tree`;
                box.appendChild(bt);

                for (const s of SKILL_TREE.filter(x => x.branch === branch)) {
                    const rank = this.player.skills[s.id] || 0;
                    const canBuy = canUnlockSkill(s.id, this.player.skills, this.player.skillPoints);
                    const node = document.createElement('div');
                    node.className = 'skill-node' + (rank > 0 ? ' unlocked' : '');
                    node.innerHTML = `<div class="item-row-info">
                        <div class="item-row-name">${s.icon} ${s.name} (${rank}/${s.maxRank})</div>
                        <div class="item-row-sub">${s.desc}</div>
                    </div>`;
                    const btn = this.makeBtn(rank >= s.maxRank ? 'MAX' : '+1', 'action-btn', () => {
                        if (!canUnlockSkill(s.id, this.player.skills, this.player.skillPoints)) return;
                        this.player.skills[s.id] = rank + 1;
                        this.player.skillPoints--;
                        this.recalcPlayerStats(true);
                        if (s.id === 'vit_hearts') this.player.hp = this.player.maxHp;
                        this.audio.play('levelup');
                        this.updateHud();
                        this.renderMenuTab();
                    });
                    btn.disabled = !canBuy;
                    node.appendChild(btn);
                    box.appendChild(node);
                }
            }
        } else if (this.activeMenuTab === 'quests') {
            if (this.quests.length === 0) {
                box.innerHTML = '<div class="item-row-sub" style="padding:10px;">No quests yet! Walk up to Village NPCs and press A to accept quests.</div>';
            } else {
                for (const q of this.quests) {
                    const row = document.createElement('div');
                    row.className = 'item-row';
                    row.style.borderLeftColor = q.turnedIn ? '#5ee370' : (q.completed ? '#f2cc38' : '#4ea8ff');
                    const status = q.turnedIn ? 'COMPLETED' : (q.completed ? 'READY TO TURN IN!' : `${q.progress}/${q.target}`);
                    row.innerHTML = `<div class="item-row-info">
                        <div class="item-row-name">${q.title} — ${status}</div>
                        <div class="item-row-sub">${q.desc} (Giver: ${q.giver})</div>
                        <div class="item-row-sub" style="color:#f2cc38">Reward: 💎${q.rewardRubies} • ${q.rewardXp} XP • Rare+ Loot</div>
                    </div>`;
                    box.appendChild(row);
                }
            }
        } else if (this.activeMenuTab === 'map') {
            const info = document.createElement('div');
            info.className = 'item-row-sub';
            info.innerHTML = `World Seed: <b>#${this.overworld.seed}</b> • Gold=Village • Purple=Ruin • Red=Dungeon`;
            box.appendChild(info);

            const mc = document.createElement('canvas');
            mc.id = 'minimap-canvas';
            mc.width = this.map.w;
            mc.height = this.map.h;
            box.appendChild(mc);
            this.drawMinimap(mc);

            const row = document.createElement('div');
            row.className = 'dlg-actions';
            row.appendChild(this.makeBtn('🎲 Generate New World', 'action-btn gold', () => {
                this.closeAllModals();
                this.initNewWorld();
                this.showToast(`Generated fresh world #${this.overworld.seed}!`);
            }));
            box.appendChild(row);
        }
    }

    drawMinimap(canvas) {
        const ctx = canvas.getContext('2d');
        const m = this.map;
        for (let y = 0; y < m.h; y++) {
            for (let x = 0; x < m.w; x++) {
                const t = m.tiles[y * m.w + x];
                let col = '#141013';
                if (m.kind === 'overworld') {
                    if (t === T_GRASS || t === T_FLOWERS || t === T_BUSH) col = '#4e9a47';
                    else if (t === T_TREE) col = '#2d6a35';
                    else if (t === T_WATER) col = '#2e7cc9';
                    else if (t === T_DIRT || t === T_BRIDGE) col = '#c49a6c';
                    else if (t === T_COBBLE || t === T_HOUSE_ROOF || t === T_HOUSE_WALL || t === T_FOUNTAIN) col = '#f2cc38';
                    else if (t === T_RUIN_FLOOR || t === T_RUIN_PILLAR || t === T_CASTLE) col = '#c471ff';
                    else if (t === T_CAVE) col = '#ff4757';
                    else if (t === T_MOUNTAIN) col = '#5c677d';
                } else {
                    if (t === D_FLOOR || t === D_CRACKED || t === D_SPIKES) col = '#5c677d';
                    else if (t === D_WALL || t === D_TORCH) col = '#8d99ae';
                    else if (t === D_STAIRS) col = '#5ee370';
                    else if (t === D_CHEST) col = '#f2cc38';
                }
                ctx.fillStyle = col;
                ctx.fillRect(x, y, 1, 1);
            }
        }
        // Highlight Structures & Player
        if (m.kind === 'overworld') {
            for (const s of m.structures) {
                ctx.fillStyle = s.type === 'village' ? '#f2cc38' : (s.type === 'ruin' ? '#c471ff' : '#ff4757');
                ctx.fillRect(s.x - 1, s.y - 1, 3, 3);
            }
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(Math.floor(this.player.x / TILE) - 1, Math.floor(this.player.y / TILE) - 1, 3, 3);
    }

    makeBtn(text, cls, onClick) {
        const b = document.createElement('button');
        b.className = cls;
        b.textContent = text;
        b.addEventListener('click', onClick);
        return b;
    }

    // =========================================================================
    // WORLD / TILE HELPERS & TRANSITIONS
    // =========================================================================
    getTile(tx, ty) {
        if (tx < 0 || ty < 0 || tx >= this.map.w || ty >= this.map.h) return T_MOUNTAIN;
        return this.map.tiles[ty * this.map.w + tx];
    }

    setTile(tx, ty, val) {
        if (tx >= 0 && ty >= 0 && tx < this.map.w && ty < this.map.h) {
            this.map.tiles[ty * this.map.w + tx] = val;
        }
    }

    collidesAt(px, py) {
        // Forgiving 10x10 hitbox centered at bottom of 16x16 sprite
        const pts = [
            [px + 3, py + 6], [px + 12, py + 6],
            [px + 3, py + 14], [px + 12, py + 14]
        ];
        for (const [x, y] of pts) {
            if (isSolidTile(this.getTile(Math.floor(x / TILE), Math.floor(y / TILE)))) return true;
        }
        return false;
    }

    enterDungeon(dInfo) {
        if (!this.dungeonCache[dInfo.id]) {
            this.dungeonCache[dInfo.id] = generateDungeon(dInfo);
            this.dungeonCache[dInfo.id]._entities = this.spawnMapEntities(this.dungeonCache[dInfo.id]);
        }
        this.overworld._entities = this.entities;
        this.map = this.dungeonCache[dInfo.id];
        this.entities = this.map._entities;
        this.drops = [];
        this.projectiles = [];
        this.player.x = this.map.spawnX;
        this.player.y = this.map.spawnY;
        this.audio.setBgmMode('dungeon');
        this.showToast(`Entered ${dInfo.name} (Lv.${dInfo.level})`);
        this.updateHud();
    }

    exitDungeon() {
        const dInfo = this.map.dungeonInfo;
        this.map._entities = this.entities;
        this.map = this.overworld;
        this.entities = this.overworld._entities || [];
        this.drops = [];
        this.projectiles = [];
        this.player.x = dInfo.returnX;
        this.player.y = dInfo.returnY;
        this.audio.setBgmMode('overworld');
        this.showToast('Returned to the Overworld');
        this.updateHud();
    }

    // =========================================================================
    // MAIN UPDATE LOOP
    // =========================================================================
    loop(now) {
        const dt = Math.min(0.05, (now - this.lastFrame) / 1000);
        this.lastFrame = now;
        if (!this.paused) {
            this.time += dt;
            this.update(dt);
        }
        this.render();
        requestAnimationFrame((t) => this.loop(t));
    }

    update(dt) {
        const p = this.player;
        const sb = this.getSkillBonuses();

        if (p.atkTimer > 0) p.atkTimer -= dt;
        if (p.atkCooldown > 0) p.atkCooldown -= dt;
        if (p.novaCooldown > 0) p.novaCooldown -= dt;
        if (p.invulnTimer > 0) p.invulnTimer -= dt;
        if (p.speedBurstTimer > 0) p.speedBurstTimer -= dt;

        // Mossy Regen shield quirk
        if (this.hasQuirk(p.shield, 'regen') && p.hp < p.maxHp && Math.floor(this.time * 0.35) !== Math.floor((this.time - dt) * 0.35)) {
            p.hp = Math.min(p.maxHp, p.hp + 1);
            this.updateHud();
        }

        // Player Movement
        let mx = (this.input.right ? 1 : 0) - (this.input.left ? 1 : 0);
        let my = (this.input.down ? 1 : 0) - (this.input.up ? 1 : 0);
        if (mx !== 0 || my !== 0) {
            const len = Math.hypot(mx, my);
            mx /= len; my /= len;
            if (Math.abs(mx) > Math.abs(my)) p.dir = mx > 0 ? 'right' : 'left';
            else p.dir = my > 0 ? 'down' : 'up';

            let spd = 68 * sb.speedMult;
            if (this.hasQuirk(p.shield, 'swift')) spd *= 1.22;
            if (p.speedBurstTimer > 0) spd *= 1.3;

            const nx = p.x + mx * spd * dt;
            if (!this.collidesAt(nx, p.y)) p.x = nx;
            const ny = p.y + my * spd * dt;
            if (!this.collidesAt(p.x, ny)) p.y = ny;

            p.walkTimer += dt;
            if (p.walkTimer > 0.16) { p.walkTimer = 0; p.walkFrame = 1 - p.walkFrame; }
        }

        // Tile triggers (Cave entrance, Dungeon stairs, Spike traps)
        const ptx = Math.floor((p.x + 8) / TILE);
        const pty = Math.floor((p.y + 10) / TILE);
        const curTile = this.getTile(ptx, pty);
        if (this.map.kind === 'overworld' && curTile === T_CAVE) {
            const dInfo = this.overworld.dungeons.find(d => d.x === ptx && d.y === pty);
            if (dInfo) { this.enterDungeon(dInfo); return; }
        } else if (this.map.kind === 'dungeon' && curTile === D_STAIRS) {
            this.exitDungeon(); return;
        } else if (curTile === D_SPIKES && p.invulnTimer <= 0) {
            this.damagePlayer(2, p.x, p.y);
        }

        // Zone label + village BGM detection
        if (this.map.kind === 'overworld') {
            const nearVillage = this.overworld.structures.find(s => s.type === 'village' && Math.hypot(s.x - ptx, s.y - pty) < 8);
            const nearRuin = this.overworld.structures.find(s => s.type === 'ruin' && Math.hypot(s.x - ptx, s.y - pty) < 6);
            const zName = nearVillage ? nearVillage.name : (nearRuin ? nearRuin.name : 'Wilds of Celda');
            document.getElementById('hud-zone').textContent = zName;
            this.audio.setBgmMode(nearVillage ? 'village' : 'overworld');
        } else {
            document.getElementById('hud-zone').textContent = this.map.name;
        }

        // Interact prompt
        const inter = this.findNearbyInteractable();
        const promptEl = document.getElementById('interact-prompt');
        if (inter) {
            promptEl.classList.remove('hidden');
            promptEl.textContent = inter.kind === 'npc' ? `A: Talk to ${inter.data.name}` :
                (inter.kind === 'chest' ? 'A: Open Chest' : (inter.kind === 'fountain' ? 'A: Heal at Fountain' : 'A: Read Sign'));
        } else {
            promptEl.classList.add('hidden');
        }

        // Enemies AI
        for (const e of this.entities) {
            if (e.hurtTimer > 0) e.hurtTimer -= dt;
            if (e.chillTimer > 0) e.chillTimer -= dt;

            const dist = Math.hypot((p.x - e.x), (p.y - e.y));
            const speedMod = e.chillTimer > 0 ? 0.45 : 1.0;

            let moveX = 0, moveY = 0;
            if (dist < (e.isBoss ? 140 : 88)) {
                const ang = Math.atan2(p.y - e.y, p.x - e.x);
                moveX = Math.cos(ang) * e.spd * speedMod;
                moveY = Math.sin(ang) * e.spd * speedMod;
            } else {
                e.aiTimer -= dt;
                if (e.aiTimer <= 0) {
                    e.aiTimer = 1.2 + Math.random() * 1.6;
                    const a = Math.random() * Math.PI * 2;
                    e.wanderX = Math.cos(a) * e.spd * 0.45;
                    e.wanderY = Math.sin(a) * e.spd * 0.45;
                }
                moveX = e.wanderX; moveY = e.wanderY;
            }

            // Boss shoots dark fireballs!
            if (e.isBoss && dist < 140) {
                e.shootTimer -= dt;
                if (e.shootTimer <= 0) {
                    e.shootTimer = 2.0;
                    const base = Math.atan2(p.y - e.y, p.x - e.x);
                    for (const off of [-0.35, 0, 0.35]) {
                        this.projectiles.push({
                            fromPlayer: false,
                            x: e.x + 8, y: e.y + 8,
                            vx: Math.cos(base + off) * 82,
                            vy: Math.sin(base + off) * 82,
                            life: 2.2, bounces: 0, color: '#ff6b35', dmg: e.dmg
                        });
                    }
                }
            }

            // Apply knockback decay
            const tx = e.x + (moveX + e.vx) * dt;
            const ty = e.y + (moveY + e.vy) * dt;
            if (!this.collidesAt(tx, e.y)) e.x = tx;
            if (!this.collidesAt(e.x, ty)) e.y = ty;
            e.vx *= Math.pow(0.01, dt);
            e.vy *= Math.pow(0.01, dt);

            // Contact damage to player
            if (dist < 12 && p.invulnTimer <= 0) {
                this.damagePlayer(e.dmg, e.x, e.y, e);
            }
        }

        // Projectiles
        for (let i = this.projectiles.length - 1; i >= 0; i--) {
            const pr = this.projectiles[i];
            pr.life -= dt;
            const nx = pr.x + pr.vx * dt;
            const ny = pr.y + pr.vy * dt;
            const hitWallX = isSolidTile(this.getTile(Math.floor(nx / TILE), Math.floor(pr.y / TILE)));
            const hitWallY = isSolidTile(this.getTile(Math.floor(pr.x / TILE), Math.floor(ny / TILE)));

            if (hitWallX || hitWallY) {
                if (pr.bounces > 0) {
                    pr.bounces--;
                    if (hitWallX) pr.vx = -pr.vx;
                    if (hitWallY) pr.vy = -pr.vy;
                } else {
                    this.projectiles.splice(i, 1);
                    continue;
                }
            } else {
                pr.x = nx; pr.y = ny;
            }

            if (pr.fromPlayer) {
                const hitE = this.entities.find(e => Math.hypot((e.x + 8) - pr.x, (e.y + 8) - pr.y) < 11);
                if (hitE) {
                    this.applyWeaponHit(hitE, Math.atan2(pr.vy, pr.vx));
                    this.projectiles.splice(i, 1);
                    continue;
                }
            } else {
                if (Math.hypot((p.x + 8) - pr.x, (p.y + 8) - pr.y) < 10 && p.invulnTimer <= 0) {
                    this.damagePlayer(pr.dmg || 3, pr.x, pr.y);
                    this.projectiles.splice(i, 1);
                    continue;
                }
            }

            if (pr.life <= 0) this.projectiles.splice(i, 1);
        }

        // Pickups & Ruby Magnet
        const magnetRange = this.hasQuirk(p.shield, 'magnet') ? 54 : 18;
        for (let i = this.drops.length - 1; i >= 0; i--) {
            const d = this.drops[i];
            d.bob += dt * 4;
            const dist = Math.hypot((p.x + 8) - d.x, (p.y + 8) - d.y);
            if (dist < magnetRange && dist > 2) {
                d.x += ((p.x + 8) - d.x) * dt * 6;
                d.y += ((p.y + 8) - d.y) * dt * 6;
            }
            if (dist < 11) {
                if (d.kind === 'ruby') {
                    p.rubies += d.value;
                    this.audio.play('gem');
                    this.addFloatText(p.x + 8, p.y, `+${d.value}💎`, '#5ee370');
                } else if (d.kind === 'heart') {
                    p.hp = Math.min(p.maxHp, p.hp + d.value);
                    this.audio.play('heart');
                    this.addFloatText(p.x + 8, p.y, `+${d.value}♥`, '#ff6b6b');
                } else if (d.kind === 'loot') {
                    p.bag.push(d.item);
                    this.audio.play('chest');
                    this.showToast(`Looted ${d.item.rarity.name}: ${d.item.name}! (START -> Gear)`);
                }
                this.drops.splice(i, 1);
                this.updateHud();
            }
        }

        // Particles & Floating Texts
        for (let i = this.particles.length - 1; i >= 0; i--) {
            const pt = this.particles[i];
            pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.life -= dt;
            if (pt.life <= 0) this.particles.splice(i, 1);
        }
        for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
            const ft = this.floatingTexts[i];
            ft.y -= 18 * dt; ft.life -= dt;
            if (ft.life <= 0) this.floatingTexts.splice(i, 1);
        }
        if (this.toastTimer > 0) {
            this.toastTimer -= dt;
            if (this.toastTimer <= 0) document.getElementById('toast-bar').classList.add('hidden');
        }
    }

    damagePlayer(rawDmg, srcX, srcY, attacker = null) {
        const p = this.player;
        const sb = this.getSkillBonuses();
        const armor = (p.shield ? p.shield.armor : 0) + sb.armorBonus;
        const dmg = Math.max(1, rawDmg - Math.floor(armor * 0.5));
        p.hp -= dmg;
        p.invulnTimer = 0.85;
        this.audio.play('hurt');
        this.addFloatText(p.x + 8, p.y, `-${dmg}`, '#ff4757');

        // Shield Quirks: Spiky Thorns & Nova Guard
        if (attacker && this.hasQuirk(p.shield, 'thorns')) {
            this.damageEnemy(attacker, Math.max(1, Math.round(rawDmg * 0.6)), false, Math.atan2(attacker.y - p.y, attacker.x - p.x), 55);
        }
        if (this.hasQuirk(p.shield, 'explosive_blk')) {
            this.spawnBurst(p.x + 8, p.y + 8, '#ffae2b', 12);
            for (const e of this.entities) {
                if (Math.hypot(e.x - p.x, e.y - p.y) < 38) {
                    this.damageEnemy(e, 4, false, Math.atan2(e.y - p.y, e.x - p.x), 110);
                }
            }
        }

        if (p.hp <= 0) {
            // Respawn in Oakhaven keeping all gear & XP!
            p.hp = p.maxHp;
            this.map = this.overworld;
            this.entities = this.overworld._entities || this.entities;
            p.x = this.overworld.spawnX;
            p.y = this.overworld.spawnY;
            this.audio.setBgmMode('village');
            this.showToast('You fell in battle and awoke at Oakhaven Fountain!');
        }
        this.updateHud();
    }

    // =========================================================================
    // RENDERER
    // =========================================================================
    render() {
        const ctx = this.ctx;
        ctx.fillStyle = '#0d0c14';
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
        if (!this.atlas.ready) return;

        // Smooth camera clamped to map bounds
        const camX = Math.max(0, Math.min(this.map.w * TILE - CANVAS_W, Math.round(this.player.x + 8 - CANVAS_W / 2)));
        const camY = Math.max(0, Math.min(this.map.h * TILE - CANVAS_H, Math.round(this.player.y + 8 - CANVAS_H / 2)));

        const startX = Math.max(0, Math.floor(camX / TILE));
        const endX = Math.min(this.map.w - 1, Math.ceil((camX + CANVAS_W) / TILE));
        const startY = Math.max(0, Math.floor(camY / TILE));
        const endY = Math.min(this.map.h - 1, Math.ceil((camY + CANVAS_H) / TILE));
        const animTick = Math.floor(this.time * 2.5) % 2;

        // 1. Tiles
        for (let y = startY; y <= endY; y++) {
            for (let x = startX; x <= endX; x++) {
                const t = this.map.tiles[y * this.map.w + x];
                const dx = x * TILE - camX;
                const dy = y * TILE - camY;
                this.drawMapTile(ctx, t, dx, dy, animTick);
            }
        }

        // 2. Drops (Rubies, Hearts, Glowing Borderlands Loot Orbs)
        for (const d of this.drops) {
            const dx = Math.round(d.x - camX - 8);
            const dy = Math.round(d.y - camY - 8 + Math.sin(d.bob) * 2);
            if (d.kind === 'ruby') {
                if (d.value >= 50) this.atlas.drawTile(ctx, 'items', ITEM.GOLD_COIN, dx, dy);
                else if (d.value >= 20) this.atlas.drawTile(ctx, 'extra', EXTRA.RUBY_RED, dx, dy);
                else if (d.value >= 5) this.atlas.drawTile(ctx, 'extra', EXTRA.RUBY_BLUE, dx, dy);
                else this.atlas.drawTile(ctx, 'items', ITEM.GEM_GREEN, dx, dy);
            } else if (d.kind === 'heart') {
                this.atlas.drawTile(ctx, 'items', ITEM.HEART_FULL, dx, dy);
            } else if (d.kind === 'loot') {
                // Borderlands-style vertical rarity light beam!
                ctx.fillStyle = d.item.rarity.color;
                ctx.globalAlpha = 0.32;
                ctx.fillRect(dx + 6, dy - 16, 4, 24);
                ctx.globalAlpha = 1.0;
                this.atlas.drawTile(ctx, 'items', ITEM[d.item.icon] ?? ITEM.SWORD, dx, dy);
            }
        }

        // 3. NPCs (with floating quest '!' or '?' marker)
        for (const npc of (this.map.npcs || [])) {
            const dx = Math.round(npc.x - camX);
            const dy = Math.round(npc.y - camY);
            this.atlas.drawTile(ctx, 'extra', npc.sprite, dx, dy);
            const myQ = this.quests.find(q => q.giver === npc.name && !q.turnedIn);
            if (!myQ || myQ.completed) {
                ctx.fillStyle = myQ && myQ.completed ? '#5ee370' : '#f2cc38';
                ctx.font = 'bold 9px monospace';
                ctx.fillText(myQ ? '?' : '!', dx + 6, dy - 2 + Math.sin(this.time * 5) * 1.5);
            }
        }

        // 4. Enemies
        for (const e of this.entities) {
            const dx = Math.round(e.x - camX);
            const dy = Math.round(e.y - camY);
            const frame = animTick === 0 ? e.s1 : e.s2;
            ctx.save();
            if (e.hurtTimer > 0) ctx.globalAlpha = 0.55;
            this.atlas.drawTile(ctx, e.sheet, frame, dx, dy, e.isBoss ? 22 : 16);
            ctx.restore();

            // Health bar when damaged or Boss
            if (e.hp < e.maxHp || e.isBoss) {
                const bw = e.isBoss ? 22 : 14;
                ctx.fillStyle = '#141013';
                ctx.fillRect(dx + 1, dy - 4, bw, 3);
                ctx.fillStyle = e.isBoss ? '#c471ff' : '#ff4757';
                ctx.fillRect(dx + 1, dy - 4, Math.max(1, Math.round(bw * (e.hp / e.maxHp))), 3);
            }
        }

        // 5. Hero
        const p = this.player;
        const px = Math.round(p.x - camX);
        const py = Math.round(p.y - camY);
        if (p.invulnTimer <= 0 || Math.floor(this.time * 16) % 2 === 0) {
            let hFrame = HERO.DOWN1;
            if (p.atkTimer > 0) {
                hFrame = p.dir === 'up' ? HERO.ATK_UP : (p.dir === 'left' ? HERO.ATK_LEFT : (p.dir === 'right' ? HERO.ATK_RIGHT : HERO.ATK_DOWN));
            } else {
                if (p.dir === 'down') hFrame = p.walkFrame ? HERO.DOWN2 : HERO.DOWN1;
                if (p.dir === 'up') hFrame = p.walkFrame ? HERO.UP2 : HERO.UP1;
                if (p.dir === 'right') hFrame = p.walkFrame ? HERO.RIGHT2 : HERO.RIGHT1;
                if (p.dir === 'left') hFrame = p.walkFrame ? HERO.LEFT2 : HERO.LEFT1;
            }
            this.atlas.drawTile(ctx, 'hero', hFrame, px, py);
        }

        // 6. Projectiles & Particles
        for (const pr of this.projectiles) {
            ctx.fillStyle = pr.color;
            ctx.beginPath();
            ctx.arc(pr.x - camX, pr.y - camY, pr.fromPlayer ? 3 : 3.5, 0, Math.PI * 2);
            ctx.fill();
        }
        for (const pt of this.particles) {
            ctx.fillStyle = pt.color;
            ctx.fillRect(Math.round(pt.x - camX), Math.round(pt.y - camY), 2, 2);
        }

        // 7. Floating Combat Text
        ctx.font = 'bold 8px monospace';
        for (const ft of this.floatingTexts) {
            ctx.fillStyle = '#000';
            ctx.fillText(ft.text, Math.round(ft.x - camX) + 1, Math.round(ft.y - camY) + 1);
            ctx.fillStyle = ft.color;
            ctx.fillText(ft.text, Math.round(ft.x - camX), Math.round(ft.y - camY));
        }
    }

    drawMapTile(ctx, t, dx, dy, animTick) {
        if (this.map.kind === 'overworld') {
            if (t === T_GRASS) this.atlas.drawTile(ctx, 'overworld', OW.GRASS, dx, dy);
            else if (t === T_FLOWERS) this.atlas.drawTile(ctx, 'overworld', OW.FLOWERS, dx, dy);
            else if (t === T_DIRT) this.atlas.drawTile(ctx, 'overworld', OW.DIRT, dx, dy);
            else if (t === T_COBBLE) this.atlas.drawTile(ctx, 'overworld', OW.COBBLE, dx, dy);
            else if (t === T_WATER) this.atlas.drawTile(ctx, 'overworld', animTick ? OW.WATER2 : OW.WATER1, dx, dy);
            else if (t === T_BRIDGE) this.atlas.drawTile(ctx, 'overworld', OW.BRIDGE, dx, dy);
            else if (t === T_TREE) this.atlas.drawTile(ctx, 'overworld', OW.TREE, dx, dy);
            else if (t === T_MOUNTAIN) this.atlas.drawTile(ctx, 'overworld', OW.MOUNTAIN, dx, dy);
            else if (t === T_CAVE) this.atlas.drawTile(ctx, 'overworld', OW.CAVE, dx, dy);
            else if (t === T_CASTLE) this.atlas.drawTile(ctx, 'overworld', OW.CASTLE, dx, dy);
            else if (t === T_BUSH) this.atlas.drawTile(ctx, 'overworld', OW.BUSH, dx, dy);
            else if (t === T_SIGN) this.atlas.drawTile(ctx, 'overworld', OW.SIGN, dx, dy);
            else if (t === T_CHEST) this.atlas.drawTile(ctx, 'overworld', OW.CHEST_CLOSED, dx, dy);
            else if (t === T_CHEST_OPEN) this.atlas.drawTile(ctx, 'overworld', OW.CHEST_OPEN, dx, dy);
            else if (t === T_HOUSE_ROOF) this.atlas.drawTile(ctx, 'extra', EXTRA.HOUSE_ROOF, dx, dy);
            else if (t === T_HOUSE_WALL) this.atlas.drawTile(ctx, 'extra', EXTRA.HOUSE_WALL, dx, dy);
            else if (t === T_RUIN_FLOOR) this.atlas.drawTile(ctx, 'extra', EXTRA.RUIN_FLOOR, dx, dy);
            else if (t === T_RUIN_PILLAR) this.atlas.drawTile(ctx, 'extra', EXTRA.RUIN_PILLAR, dx, dy);
            else if (t === T_FOUNTAIN) {
                this.atlas.drawTile(ctx, 'overworld', OW.COBBLE, dx, dy);
                this.atlas.drawTile(ctx, 'extra', EXTRA.FOUNTAIN, dx, dy);
            }
        } else {
            if (t === D_VOID) return;
            if (t === D_FLOOR) this.atlas.drawTile(ctx, 'dungeon', DG.FLOOR, dx, dy);
            else if (t === D_CRACKED) this.atlas.drawTile(ctx, 'dungeon', DG.CRACKED, dx, dy);
            else if (t === D_WALL) this.atlas.drawTile(ctx, 'dungeon', DG.WALL, dx, dy);
            else if (t === D_TORCH) this.atlas.drawTile(ctx, 'dungeon', animTick ? DG.TORCH2 : DG.TORCH1, dx, dy);
            else if (t === D_GATE) this.atlas.drawTile(ctx, 'dungeon', DG.GATE, dx, dy);
            else if (t === D_BOSS_DOOR) this.atlas.drawTile(ctx, 'dungeon', DG.BOSS_DOOR, dx, dy);
            else if (t === D_STAIRS) this.atlas.drawTile(ctx, 'dungeon', DG.STAIRS, dx, dy);
            else if (t === D_PLATE) this.atlas.drawTile(ctx, 'dungeon', DG.PLATE, dx, dy);
            else if (t === D_SPIKES) this.atlas.drawTile(ctx, 'dungeon', DG.SPIKES, dx, dy);
            else if (t === D_STATUE) this.atlas.drawTile(ctx, 'dungeon', DG.STATUE, dx, dy);
            else if (t === D_CHEST) {
                this.atlas.drawTile(ctx, 'dungeon', DG.FLOOR, dx, dy);
                this.atlas.drawTile(ctx, 'overworld', OW.CHEST_CLOSED, dx, dy);
            } else if (t === D_CHEST_OPEN) {
                this.atlas.drawTile(ctx, 'dungeon', DG.FLOOR, dx, dy);
                this.atlas.drawTile(ctx, 'overworld', OW.CHEST_OPEN, dx, dy);
            }
        }
    }

    // =========================================================================
    // HUD & EFFECTS HELPERS
    // =========================================================================
    updateHud() {
        const p = this.player;
        const maxHearts = Math.ceil(p.maxHp / 2);
        let hStr = '';
        for (let i = 0; i < Math.min(maxHearts, 10); i++) {
            const rem = p.hp - i * 2;
            hStr += rem >= 2 ? '❤️' : (rem === 1 ? '💔' : '🖤');
        }
        document.getElementById('hud-hearts').textContent = `${hStr} ${p.hp}/${p.maxHp}`;
        document.getElementById('hud-lvl').textContent = `LV ${p.level}`;
        document.getElementById('hud-xp-fill').style.width = `${Math.min(100, (p.xp / xpForLevel(p.level)) * 100)}%`;
        document.getElementById('hud-sp-badge').classList.toggle('hidden', p.skillPoints <= 0);
        document.getElementById('hud-rubies').textContent = p.rubies;
        document.getElementById('hud-potions').textContent = p.potions;
    }

    showToast(msg) {
        const el = document.getElementById('toast-bar');
        el.textContent = msg;
        el.classList.remove('hidden');
        this.toastTimer = 3.2;
    }

    spawnBurst(x, y, color, count = 8) {
        for (let i = 0; i < count; i++) {
            const a = Math.random() * Math.PI * 2;
            const s = 20 + Math.random() * 55;
            this.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, color, life: 0.25 + Math.random() * 0.25 });
        }
    }

    addFloatText(x, y, text, color) {
        this.floatingTexts.push({ x: x - 6, y, text, color, life: 0.7 });
    }

    dirToAngle(dir) {
        if (dir === 'up') return -Math.PI / 2;
        if (dir === 'down') return Math.PI / 2;
        if (dir === 'left') return Math.PI;
        return 0;
    }
}

window.addEventListener('DOMContentLoaded', () => {
    window.celdaGame = new MythOfCeldaGame();
});
