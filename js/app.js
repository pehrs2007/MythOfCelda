// POTTERY & POLLEN — Unified PS1 Canvas Greenhouse, Wooden Shelf, Adjacency & Storefront
import {
    createStarterPlants, crossPlants, getTier, getWeirdnessScore,
    getPlantValue, PLANT_TYPES, SERUMS,
    LEAF_TYPES, BLOOM_TYPES, POT_SHAPES, ORBITER_TYPES, SILHOUETTES
} from './genetics.js';
import { PS1Renderer, applyPS1PostProcess } from './ps1renderer.js';
import { drawPixelText, drawPS1Box, drawPS1Button } from './pixelfont.js';
import { CozyAudio } from './cozyaudio.js';

const W = 320;
const H = 520;
const SAVE_KEY = 'pottery_pollen_ps1_v3';
const COLS = 4;
const ROWS = 3;
const MAX_SHELF = COLS * ROWS;

const CUSTOMER_ORDERS = [
    {
        who: 'CHEF BROM', req: 'CARNIVORE (+65%)', bonus: 0.65,
        match: (p) => !p.dead && p.dna.plantType === 'carnivore',
        npc: { hat: 'chef', robe: [236, 232, 224], trim: [195, 72, 66], beard: [120, 74, 44] }
    },
    {
        who: 'FORGETFUL ED', req: 'SUCCULENT (+55%)', bonus: 0.55,
        match: (p) => !p.dead && (p.dna.plantType === 'succulent' || p.dna.droughtResist >= 0.72),
        npc: { hat: 'straw', robe: [122, 102, 76], trim: [90, 148, 92], glasses: true }
    },
    {
        who: 'BEEKEEPER', req: 'NECTAR PLANT (+60%)', bonus: 0.60,
        match: (p) => !p.dead && p.dna.plantType === 'nectar',
        npc: { hat: 'straw', robe: [222, 184, 72], trim: [52, 42, 34] }
    },
    {
        who: 'CELLAR SAGE', req: 'MYCELIUM (+65%)', bonus: 0.65,
        match: (p) => !p.dead && (p.dna.plantType === 'mycelium' || p.dna.bloomType === 'mushroom'),
        npc: { hat: 'mushroom', hatCol: [176, 86, 138], robe: [82, 62, 108], trim: [190, 152, 225], beard: [228, 224, 214] }
    },
    {
        who: 'WIND WITCH', req: 'POLLINATOR (+65%)', bonus: 0.65,
        match: (p) => !p.dead && p.dna.plantType === 'pollinator',
        npc: { hat: 'witch', hatCol: [48, 84, 92], robe: [54, 104, 112], trim: [145, 224, 232] }
    },
    {
        who: 'NIGHT APOTH.', req: 'GLOWING BLOOM (+60%)', bonus: 0.60,
        match: (p) => !p.dead && (p.dna.bloomGlow > 0.25 || p.dna.bloomType === 'lantern'),
        npc: { hat: 'hood', hatCol: [42, 48, 56], robe: [38, 44, 52], trim: [108, 212, 158], glowEyes: [120, 245, 168] }
    },
    {
        who: 'THE WATCHER', req: 'EYE MUTATION (+85%)', bonus: 0.85,
        match: (p) => !p.dead && p.dna.bloomType === 'eye',
        npc: { hat: 'hood', hatCol: [124, 38, 54], robe: [94, 28, 44], trim: [242, 178, 92], glowEyes: [255, 210, 96] }
    },
    {
        who: 'STARGAZER', req: 'ASTRAL/ORBIT (+80%)', bonus: 0.80,
        match: (p) => !p.dead && (p.dna.orbiter !== 'none' || p.dna.floatingGap > 0.04),
        npc: { hat: 'wizard', hatCol: [56, 46, 118], robe: [48, 40, 104], trim: [245, 208, 96], beard: [215, 220, 235] }
    },
    {
        who: 'ROYAL POTTER', req: 'RARE POT (+65%)', bonus: 0.65,
        match: (p) => !p.dead && ['chalice', 'hex_crystal', 'floating_stone'].includes(p.dna.potShape),
        npc: { hat: 'crown', robe: [138, 42, 74], trim: [242, 204, 56] }
    },
    {
        who: 'DR. WALTER', req: 'GEN 2+ MATURE (+45%)', bonus: 0.45,
        match: (p) => !p.dead && p.gen >= 2 && p.growth >= 0.99,
        npc: { hat: 'scientist', robe: [212, 214, 210], shirt: [158, 174, 184], trim: [156, 38, 38], hair: [204, 202, 198], glasses: true }
    },
    {
        who: 'THE BRIEFCASE', req: 'WEIRDNESS 50+ (+75%)', bonus: 0.75,
        match: (p) => !p.dead && getWeirdnessScore(p.dna) >= 50,
        npc: { hat: 'cap', hatCol: [58, 64, 72], robe: [54, 62, 74], shirt: [195, 202, 208], trim: [36, 42, 58], skin: [204, 178, 162], glowEyes: [148, 224, 186] }
    },
    {
        who: 'GUARD BARNARD', req: 'ANY MATURE (+25%)', bonus: 0.25,
        match: (p) => !p.dead && p.growth >= 0.99,
        npc: { hat: 'cap', hatCol: [48, 62, 86], robe: [66, 86, 114], shirt: [176, 188, 198], trim: [32, 42, 62] }
    }
];

class PS1GreenhouseGame {
    constructor() {
        this.canvas = document.getElementById('screen');
        this.ctx = this.canvas.getContext('2d', { willReadFrequently: true });
        this.renderer = new PS1Renderer(this.canvas);
        this.audio = new CozyAudio();

        this.enableDither = true;
        this.tab = 'bench';        // 'bench' | 'shelf' | 'shop' | 'dna'
        this.shelfMode = 'inspect';// 'inspect' | 'care' | 'pickA' | 'pickB' | 'move'
        this.dnaSubTab = 'genome'; // 'genome' | 'log'
        this.logPage = 0;
        this.moveSourceSlot = -1;
        this.shopPage = 0;
        this.discovered = new Set();

        this.plants = [];
        this.selectedId = null;
        this.parentAId = null;
        this.parentBId = null;
        this.coins = 40;
        this.inventory = {
            bug_food: 2,
            growth_serum: 1,
            wild_spores: 1,
            fey_pollen: 1,
            ocular_dew: 0,
            astral_elixir: 0,
            prismatic_tonic: 0,
            relic_clay: 0
        };
        this.selectedCrossSerum = null;
        this.orders = [this.rollOrder(), this.rollOrder()];
        this.activeOrderIdx = 0;
        this.npcHappyTimer = 0;
        this.npcTalkTimer = 2.2;

        this.pendingSeedlings = null;
        this.hitboxes = [];

        this.rotY = 0.45;
        this.tiltX = 0.22;
        this.autoSpin = true;
        this.time = 0;
        this.lastFrame = performance.now();
        this.waterCooldown = 0;
        this.toast = '';
        this.toastTimer = 0;
        this.waterDrops = [];

        this.loadState();
        this.ensureDistinctParents();
        for (const p of this.plants) this.registerDiscoveries(p, true);
        this.orders = [this.rollOrder(), this.rollOrder()];
        this.bindPointer();
        requestAnimationFrame((t) => this.loop(t));
    }

    rollOrder(excludeWho = null) {
        const genMax = this.plants.length ? Math.max(...this.plants.map(p => p.gen)) : 0;
        let pool = CUSTOMER_ORDERS.filter(o => o.who !== excludeWho);
        if (genMax < 2) {
            pool = pool.filter(o => !['THE WATCHER', 'STARGAZER', 'THE BRIEFCASE'].includes(o.who));
        }
        return pool[Math.floor(Math.random() * pool.length)];
    }

    loadState() {
        try {
            const raw = localStorage.getItem(SAVE_KEY);
            if (raw) {
                const d = JSON.parse(raw);
                if (Array.isArray(d.plants) && d.plants.length > 0) {
                    this.plants = d.plants;
                    this.ensureSlots();
                    this.selectedId = d.selectedId || this.plants[0].id;
                    this.parentAId = d.parentAId || this.plants[0].id;
                    this.parentBId = d.parentBId || (this.plants[1] ? this.plants[1].id : this.plants[0].id);
                    this.coins = typeof d.coins === 'number' ? d.coins : 40;
                    if (d.inventory) this.inventory = { ...this.inventory, ...d.inventory };
                    if (Array.isArray(d.discovered)) this.discovered = new Set(d.discovered);
                    return;
                }
            }
        } catch (_) {}
        this.plants = createStarterPlants();
        this.ensureSlots();
        this.selectedId = this.plants[0].id;
        this.parentAId = this.plants[0].id;
        this.parentBId = this.plants[1].id;
    }

    ensureDistinctParents() {
        if (this.plants.length < 2) return;
        if (!this.plants.some(p => p.id === this.parentAId)) this.parentAId = this.plants[0].id;
        if (!this.plants.some(p => p.id === this.parentBId) || this.parentBId === this.parentAId) {
            const other = this.plants.find(p => p.id !== this.parentAId);
            if (other) this.parentBId = other.id;
        }
    }

    ensureSlots() {
        const used = new Set();
        for (const p of this.plants) {
            if (typeof p.slot !== 'number' || p.slot < 0 || p.slot >= MAX_SHELF || used.has(p.slot)) {
                for (let s = 0; s < MAX_SHELF; s++) {
                    if (!used.has(s)) { p.slot = s; break; }
                }
            }
            used.add(p.slot);
        }
    }

    findFreeSlot(nearSlot = -1) {
        const used = new Set(this.plants.map(p => p.slot));
        if (nearSlot >= 0) {
            for (const s of this.getAdjacentSlots(nearSlot)) {
                if (!used.has(s)) return s;
            }
        }
        for (let s = 0; s < MAX_SHELF; s++) if (!used.has(s)) return s;
        return -1;
    }

    getPlantAtSlot(slot) {
        return this.plants.find(p => p.slot === slot) || null;
    }

    getAdjacentSlots(slot) {
        const c = slot % COLS, r = Math.floor(slot / COLS);
        const res = [];
        if (c > 0) res.push(slot - 1);
        if (c < COLS - 1) res.push(slot + 1);
        if (r > 0) res.push(slot - COLS);
        if (r < ROWS - 1) res.push(slot + COLS);
        return res;
    }

    getAdjacencyBonuses(plant) {
        const neighbors = this.getAdjacentSlots(plant.slot)
            .map(s => this.getPlantAtSlot(s))
            .filter(n => n && !n.dead);
        return {
            growthBoost: neighbors.some(n => n.dna.plantType === 'mycelium'),
            attractsFlies: neighbors.some(n => n.dna.plantType === 'nectar'),
            pollenNeighbor: neighbors.find(n => n.dna.plantType === 'pollinator') || null,
            neighbors
        };
    }

    saveState() {
        try {
            localStorage.setItem(SAVE_KEY, JSON.stringify({
                plants: this.plants,
                selectedId: this.selectedId,
                parentAId: this.parentAId,
                parentBId: this.parentBId,
                coins: this.coins,
                inventory: this.inventory,
                discovered: Array.from(this.discovered)
            }));
        } catch (_) {}
    }

    getPlant(id) { return this.plants.find(p => p.id === id) || this.plants[0]; }
    getSelected() { return this.getPlant(this.selectedId); }

    showToast(msg) {
        this.toast = msg.toUpperCase();
        this.toastTimer = 2.8;
    }

    // =========================================================================
    // POINTER / TOUCH INPUT
    // =========================================================================
    canvasCoords(e) {
        const r = this.canvas.getBoundingClientRect();
        return {
            x: (e.clientX - r.left) * (W / r.width),
            y: (e.clientY - r.top) * (H / r.height)
        };
    }

    bindPointer() {
        let draggingStage = false;
        let downX = 0, downY = 0, lastX = 0, lastY = 0;

        this.canvas.addEventListener('pointerdown', (e) => {
            e.preventDefault();
            this.audio.unlock();
            const pt = this.canvasCoords(e);
            downX = lastX = pt.x;
            downY = lastY = pt.y;
            this.canvas.setPointerCapture(e.pointerId);
            if (!this.pendingSeedlings && pt.y >= 22 && pt.y <= 246) {
                draggingStage = true;
                this.autoSpin = false;
            }
        });

        this.canvas.addEventListener('pointermove', (e) => {
            if (!draggingStage) return;
            const pt = this.canvasCoords(e);
            this.rotY += (pt.x - lastX) * 0.024;
            this.tiltX = Math.max(-0.22, Math.min(0.85, this.tiltX + (pt.y - lastY) * 0.015));
            lastX = pt.x; lastY = pt.y;
        });

        const endPointer = (e) => {
            const pt = this.canvasCoords(e);
            const moved = Math.hypot(pt.x - downX, pt.y - downY);
            draggingStage = false;
            if (moved < 8) {
                for (let i = this.hitboxes.length - 1; i >= 0; i--) {
                    const hb = this.hitboxes[i];
                    if (pt.x >= hb.x && pt.x <= hb.x + hb.w && pt.y >= hb.y && pt.y <= hb.y + hb.h) {
                        hb.fn();
                        break;
                    }
                }
            }
        };
        this.canvas.addEventListener('pointerup', endPointer);
        this.canvas.addEventListener('pointercancel', () => { draggingStage = false; });
    }

    addHit(x, y, w, h, fn) { this.hitboxes.push({ x, y, w, h, fn }); }

    // =========================================================================
    // ACTIONS (Care, Feeding, Crossing, Shelf, Storefront)
    // =========================================================================
    waterSelected() {
        const p = this.getSelected();
        if (p.dead) { this.showToast('PLANT IS DEAD - CLEAR POT'); return; }
        if (this.waterCooldown > 0) return;
        this.waterCooldown = 0.8;
        this.audio.playWater();
        for (let i = 0; i < 10; i++) {
            this.waterDrops.push({
                x: 135 + Math.random() * 50, y: 78 + Math.random() * 32,
                vy: 48 + Math.random() * 45, life: 0.7
            });
        }
        p.hydration = Math.min(100, (p.hydration ?? 60) + 32);
        if (p.hydration > (p.dna.overwaterLimit || 92)) {
            this.showToast('TOO WET! ROOTS ARE ROTTING!');
        } else {
            this.showToast(`WATERED! MOISTURE ${Math.round(p.hydration)}%`);
        }
        this.saveState();
    }

    feedSelected() {
        const p = this.getSelected();
        if (p.dead) return;
        if (p.dna.plantType !== 'carnivore') {
            this.showToast('ONLY CARNIVORES EAT FLIES!');
            return;
        }
        if ((this.inventory.bug_food || 0) <= 0) {
            this.showToast('NO FLIES - BUY OR PLACE NEXT TO NECTAR!');
            return;
        }
        this.inventory.bug_food--;
        p.hunger = Math.min(100, (p.hunger ?? 50) + 45);
        p.health = Math.min(100, (p.health ?? 100) + 15);
        this.audio.playSerum();
        this.showToast(`CHOMP! FED ${p.name}`);
        this.saveState();
    }

    useGrowthSerum() {
        const p = this.getSelected();
        if (p.dead) return;
        if ((this.inventory.growth_serum || 0) <= 0) {
            this.showToast('NO GROWTH SERUM - BUY IN SHOP');
            return;
        }
        if (p.growth >= 0.99) {
            this.showToast('ALREADY FULLY MATURE');
            return;
        }
        this.inventory.growth_serum--;
        p.growth = 1.0;
        this.audio.playSerum();
        this.showToast('INSTANT FULL BLOOM!');
        this.saveState();
    }

    clearDeadPlant() {
        const p = this.getSelected();
        if (!p.dead) return;
        if (this.plants.length <= 1) {
            // Rescue with a fresh basil if somehow all died
            const fresh = createStarterPlants()[0];
            fresh.slot = 0;
            this.plants = [fresh];
            this.selectedId = fresh.id;
            this.showToast('CLEARED POT & PLANTED FRESH BASIL');
        } else {
            this.plants = this.plants.filter(x => x.id !== p.id);
            this.selectedId = this.plants[0].id;
            this.ensureDistinctParents();
            this.showToast('COMPOSTED WITHERED PLANT');
        }
        this.audio.playClick();
        this.saveState();
    }

    cycleCrossSerum() {
        const owned = SERUMS.filter(s => s.kind === 'cross' && (this.inventory[s.id] || 0) > 0);
        const opts = [null, ...owned.map(s => s.id)];
        const idx = opts.indexOf(this.selectedCrossSerum);
        this.selectedCrossSerum = opts[(idx + 1) % opts.length];
        this.audio.playClick();
    }

    startCross() {
        if (this.plants.length >= MAX_SHELF) {
            this.showToast('SHELF FULL (12/12) - SELL IN SHOP');
            return;
        }
        const pA = this.getPlant(this.parentAId);
        const pB = this.getPlant(this.parentBId);
        if (pA.id === pB.id) { this.showToast('PARENTS A & B MUST BE DIFFERENT!'); return; }
        if (pA.dead || pB.dead) { this.showToast('CANNOT CROSS DEAD PLANTS!'); return; }
        if (pA.growth < 0.99 || pB.growth < 0.99) { this.showToast('WAIT FOR PARENTS TO MATURE!'); return; }

        let serum = this.selectedCrossSerum;
        if (serum && (this.inventory[serum] || 0) > 0) {
            this.inventory[serum]--;
            if (this.inventory[serum] <= 0) this.selectedCrossSerum = null;
        } else {
            serum = null;
        }

        this.pendingSeedlings = [
            crossPlants(pA, pB, serum),
            crossPlants(pA, pB, serum),
            crossPlants(pA, pB, serum)
        ];
        this.audio.playCross(this.pendingSeedlings[0].gen);
        this.saveState();
    }

    registerDiscoveries(plant, silent = false) {
        const d = plant.dna;
        const keys = [
            ['type:' + d.plantType, d.plantType],
            ['bloom:' + d.bloomType, d.bloomType],
            ['leaf:' + d.leafType, d.leafType],
            ['pot:' + d.potShape, d.potShape],
            ['orb:' + d.orbiter, d.orbiter],
            ['sil:' + (d.silhouette || 'upright'), d.silhouette || 'upright']
        ];
        const newlyFound = [];
        for (const [k, label] of keys) {
            if (!this.discovered.has(k)) {
                this.discovered.add(k);
                newlyFound.push(label.replace('_', ' '));
            }
        }
        if (!silent && newlyFound.length > 0) {
            const reward = newlyFound.length * 15;
            this.coins += reward;
            this.audio.playCoin();
            this.showToast(`NEW TRAIT: ${newlyFound[0]}! +${reward}G`);
        }
    }

    pickSeedling(child) {
        const slot = this.findFreeSlot();
        if (slot < 0) { this.showToast('SHELF FULL!'); return; }
        child.slot = slot;
        child.growth = 0.08;
        this.plants.push(child);
        this.selectedId = child.id;
        this.pendingSeedlings = null;
        this.autoSpin = true;
        this.tab = 'bench';
        this.audio.playWater();
        this.showToast(`POTTED ${child.name} ON SHELF!`);
        this.registerDiscoveries(child, false);
        this.saveState();
    }

    sellToOrder(orderIdx) {
        const p = this.getSelected();
        if (p.locked) {
            this.showToast('PLANT IS LOCKED! UNLOCK ON BENCH');
            return;
        }
        if (this.plants.length <= 2) {
            this.showToast('KEEP AT LEAST 2 PLANTS TO BREED!');
            return;
        }
        const ord = this.orders[orderIdx];
        const baseVal = getPlantValue(p);
        const matched = ord.match(p);
        const earned = matched ? Math.round(baseVal * (1 + ord.bonus)) : baseVal;

        this.coins += earned;
        this.plants = this.plants.filter(x => x.id !== p.id);
        this.selectedId = this.plants[0].id;
        this.ensureDistinctParents();
        this.activeOrderIdx = orderIdx;
        this.npcHappyTimer = 1.4;
        this.orders[orderIdx] = this.rollOrder(this.orders[1 - orderIdx].who);
        this.audio.playCoin();
        this.showToast(matched ? `${ord.who} LOVED IT! +${earned}G` : `SOLD FOR +${earned}G`);
        this.saveState();
    }

    buySerum(serum) {
        if (this.coins < serum.price) { this.showToast('NOT ENOUGH GOLD!'); return; }
        this.coins -= serum.price;
        this.inventory[serum.id] = (this.inventory[serum.id] || 0) + 1;
        this.audio.playCoin();
        this.showToast(`BOUGHT ${serum.short}!`);
        this.saveState();
    }

    // =========================================================================
    // SIMULATION LOOP (Cozy Intervals: Hydration, Overwater Rot, Hunger, Adjacency!)
    // =========================================================================
    loop(now) {
        const dt = Math.min(0.05, (now - this.lastFrame) / 1000);
        this.lastFrame = now;
        this.time += dt;

        for (const p of this.plants) {
            if (p.dead) continue;
            const adj = this.getAdjacencyBonuses(p);

            // 1. Hydration drains over longer cozy intervals (~70s to ~220s depending on droughtResist)
            const resist = p.dna.droughtResist ?? 0.45;
            const drainRate = 0.42 + (1.0 - resist) * 0.85; // % per second
            p.hydration = Math.max(0, (p.hydration ?? 65) - drainRate * dt);

            // 2. Carnivore hunger (slower drain; auto-fed if next to a Nectar plant!)
            if (p.dna.plantType === 'carnivore') {
                if (adj.attractsFlies) {
                    p.hunger = Math.min(100, (p.hunger ?? 80) + 2.4 * dt);
                } else {
                    p.hunger = Math.max(0, (p.hunger ?? 80) - 0.65 * dt);
                }
            }

            // 3. Health & Death from Drought, Overwatering Rot, or Starvation
            const overwatered = p.hydration > (p.dna.overwaterLimit || 92);
            const parched = p.hydration < 10;
            const starving = p.dna.plantType === 'carnivore' && (p.hunger ?? 80) < 10;

            if (overwatered || parched || starving) {
                const dmg = overwatered ? 3.8 : (parched ? 2.4 : 2.0);
                p.health = Math.max(0, (p.health ?? 100) - dmg * dt);
                if (p.health <= 0) {
                    p.dead = true;
                    this.showToast(`${p.name} ${overwatered ? 'ROTTED (OVERWATER)' : (starving ? 'STARVED!' : 'DRIED OUT!')}`);
                }
            } else {
                p.health = Math.min(100, (p.health ?? 100) + 1.5 * dt);
            }

            // 4. Growth (requires moisture > 14, boosted +60% by adjacent Mycelium!)
            if (p.growth < 1.0 && p.hydration >= 14 && !overwatered) {
                const dur = p.growDuration || 16;
                const mult = adj.growthBoost ? 1.6 : 1.0;
                p.growth = Math.min(1.0, p.growth + (dt / dur) * mult);
            }

            // 5. Pollinator Adjacency Bonus: occasionally sprouts a free cross into an adjacent empty slot!
            if (p.dna.plantType === 'pollinator' && p.growth >= 0.99 && this.plants.length < MAX_SHELF) {
                p.pollenTimer = (p.pollenTimer || 0) + dt;
                if (p.pollenTimer > 28) {
                    p.pollenTimer = 0;
                    const mate = adj.neighbors.find(n => n.growth >= 0.99);
                    const freeSlot = this.findFreeSlot(p.slot);
                    if (mate && freeSlot >= 0) {
                        const child = crossPlants(p, mate, null);
                        child.slot = freeSlot;
                        this.plants.push(child);
                        this.audio.playCross(child.gen);
                        this.showToast(`POLLEN DRIFT! ${child.name} SPROUTED!`);
                        this.registerDiscoveries(child, false);
                        this.saveState();
                    }
                }
            }
        }

        if (this.waterCooldown > 0) this.waterCooldown -= dt;
        if (this.toastTimer > 0) this.toastTimer -= dt;
        if (this.npcHappyTimer > 0) this.npcHappyTimer -= dt;
        if (this.npcTalkTimer > 0) this.npcTalkTimer -= dt;
        for (let i = this.waterDrops.length - 1; i >= 0; i--) {
            const d = this.waterDrops[i];
            d.y += d.vy * dt; d.life -= dt;
            if (d.life <= 0) this.waterDrops.splice(i, 1);
        }
        if (this.autoSpin && !this.pendingSeedlings) this.rotY += dt * 0.34;

        this.renderFrame();
        requestAnimationFrame((t) => this.loop(t));
    }

    // =========================================================================
    // UNIFIED PS1 CANVAS RENDERER
    // =========================================================================
    renderFrame() {
        const ctx = this.ctx;
        this.hitboxes = [];
        ctx.fillStyle = '#1b1612';
        ctx.fillRect(0, 0, W, H);

        // 1. TOP BAR (y: 0..22)
        drawPS1Box(ctx, 0, 0, W, 22, '#241e19', '#6e5e4d', '#0f0c09');
        drawPixelText(ctx, 'POTTERY & POLLEN', 6, 7, '#e6c982');
        drawPixelText(ctx, `${this.coins}G`, 226, 7, '#ffd66b', 1, 'right');

        drawPS1Button(ctx, 232, 3, 40, 16, 'CRT', { active: this.enableDither });
        this.addHit(232, 3, 40, 16, () => { this.enableDither = !this.enableDither; this.audio.playClick(); });
        drawPS1Button(ctx, 275, 3, 41, 16, this.audio.muted ? 'OFF' : 'SND', { active: !this.audio.muted });
        this.addHit(275, 3, 41, 16, () => { this.audio.toggleMute(); });

        // 2. 3D PS1 VIEWPORT (y: 22..246)
        const sel = this.getSelected();
        const activeOrd = this.orders[this.activeOrderIdx] || this.orders[0];
        this.renderer.renderInViewport(sel, this.rotY, this.tiltX, this.time, 0, 22, W, 224, {
            isShop: this.tab === 'shop',
            npcStyle: this.tab === 'shop' ? activeOrd.npc : null,
            npcHappy: this.npcHappyTimer,
            npcTalk: this.npcTalkTimer
        });
        if (this.tab === 'shop' && activeOrd) {
            // PS1 speech tag above the 3D NPC (tap NPC to cycle visiting customers!)
            drawPS1Box(ctx, 166, 48, 148, 26, '#1f1914', activeOrd.match(sel) ? '#78d4a2' : '#e6c982');
            drawPixelText(ctx, activeOrd.who, 240, 52, '#ffd66b', 1, 'center');
            drawPixelText(ctx, activeOrd.req, 240, 63, activeOrd.match(sel) ? '#78d4a2' : '#efe7d6', 1, 'center');
            this.addHit(166, 48, 148, 140, () => {
                this.activeOrderIdx = 1 - this.activeOrderIdx;
                this.npcTalkTimer = 2.4;
                this.audio.playClick();
            });
        }

        // Water drops
        ctx.fillStyle = '#8ad8f0';
        for (const d of this.waterDrops) ctx.fillRect(Math.round(d.x), Math.round(d.y), 2, 4);

        // Buzzing pixel flies if Nectar or Carnivore!
        if (!sel.dead && (sel.dna.plantType === 'nectar' || (sel.dna.plantType === 'carnivore' && this.getAdjacencyBonuses(sel).attractsFlies))) {
            for (let i = 0; i < 3; i++) {
                const fx = 160 + Math.cos(this.time * 3.2 + i * 2.1) * 42;
                const fy = 110 + Math.sin(this.time * 4.5 + i * 1.7) * 24;
                ctx.fillStyle = '#181410';
                ctx.fillRect(Math.round(fx), Math.round(fy), 2, 2);
                ctx.fillStyle = '#efe7d6';
                ctx.fillRect(Math.round(fx) - 1, Math.round(fy) - 1, 1, 1);
            }
        }

        // Plant Nameplate & Archetype Badge
        const tier = getTier(sel.gen);
        const ptype = PLANT_TYPES[sel.dna.plantType] || PLANT_TYPES.herb;
        drawPixelText(ctx, sel.dead ? `${sel.name} (DEAD)` : sel.name, 8, 27, sel.dead ? '#e86a6a' : '#fff7e0');
        drawPixelText(ctx, `${ptype.label} - ${sel.latin}`, 8, 37, ptype.color);
        drawPixelText(ctx, `GEN ${sel.gen} ${tier.name}`, W - 8, 27, tier.color, 1, 'right');
        drawPixelText(ctx, `VAL ${getPlantValue(sel)}G`, W - 8, 37, '#ffd66b', 1, 'right');

        // Compact Care Bars at bottom of 3D Stage (Moisture + Food/Growth)
        if (!sel.dead) {
            const hyd = Math.round(sel.hydration ?? 65);
            const lim = sel.dna.overwaterLimit || 92;
            const hydCol = hyd > lim ? '#ff6b6b' : (hyd < 18 ? '#e6a86a' : '#6ec4e8');
            const hydLbl = hyd > lim ? 'ROT!' : (hyd < 18 ? 'DRY!' : `H2O ${hyd}%`);
            drawPS1Box(ctx, 6, 224, 96, 16, '#1a1511', '#6e5e4d');
            ctx.fillStyle = hydCol;
            ctx.fillRect(9, 227, Math.floor(90 * (hyd / 100)), 10);
            // Safe-zone MAX H2O rot-limit tick mark!
            const limX = 9 + Math.floor(90 * (lim / 100));
            ctx.fillStyle = '#ff6b6b';
            ctx.fillRect(limX, 225, 2, 14);
            drawPixelText(ctx, hydLbl, 54, 229, '#fff7e0', 1, 'center');

            if (sel.dna.plantType === 'carnivore') {
                const hun = Math.round(sel.hunger ?? 80);
                drawPS1Box(ctx, 106, 224, 96, 16, '#1a1511', '#6e5e4d');
                ctx.fillStyle = hun < 20 ? '#ff6b6b' : '#e88b6a';
                ctx.fillRect(109, 227, Math.floor(90 * (hun / 100)), 10);
                drawPixelText(ctx, hun < 20 ? 'HUNGRY!' : `FED ${hun}%`, 154, 229, '#fff7e0', 1, 'center');
            }

            if (sel.growth < 0.99) {
                const gx = sel.dna.plantType === 'carnivore' ? 206 : 106;
                const gw = sel.dna.plantType === 'carnivore' ? 108 : 112;
                drawPS1Box(ctx, gx, 224, gw, 16, '#1a1511', '#6e5e4d');
                ctx.fillStyle = '#5eb878';
                ctx.fillRect(gx + 3, 227, Math.floor((gw - 6) * sel.growth), 10);
                drawPixelText(ctx, `GROW ${Math.floor(sel.growth * 100)}%`, gx + gw / 2, 229, '#fff7e0', 1, 'center');
            }
        }

        // 3. PS1 TAB BAR (y: 246..270)
        const tabs = [
            { id: 'bench', label: 'BENCH' },
            { id: 'shelf', label: `SHELF ${this.plants.length}` },
            { id: 'shop',  label: 'SHOP' },
            { id: 'dna',   label: 'DNA' }
        ];
        tabs.forEach((t, i) => {
            const tx = i * 80;
            drawPS1Button(ctx, tx, 246, 80, 24, t.label, { active: this.tab === t.id });
            this.addHit(tx, 246, 80, 24, () => {
                this.tab = t.id;
                if (t.id === 'shelf') this.shelfMode = 'inspect';
                if (t.id === 'shop') this.npcTalkTimer = 2.4;
                this.moveSourceSlot = -1;
                this.audio.playClick();
            });
        });

        // 4. BOTTOM PANEL (y: 270..520)
        drawPS1Box(ctx, 0, 270, W, H - 270, '#221c17', '#5c4e40', '#0f0c09');

        if (this.tab === 'bench') this.renderBenchTab(ctx, sel);
        else if (this.tab === 'shelf') this.renderShelfTab(ctx);
        else if (this.tab === 'shop') this.renderShopTab(ctx, sel);
        else if (this.tab === 'dna') this.renderDnaTab(ctx, sel);

        // 5. SEEDLING MODAL
        if (this.pendingSeedlings) this.renderSeedlingModal(ctx);

        // 6. TOAST
        if (this.toastTimer > 0 && this.toast) {
            drawPS1Box(ctx, 12, 198, W - 24, 20, '#1e1812', '#e6c982');
            drawPixelText(ctx, this.toast, W / 2, 205, '#fff6dc', 1, 'center');
        }

        // 7. FULL-SCREEN PS1 BAYER DITHER + SCANLINES
        applyPS1PostProcess(ctx, W, H, this.enableDither);
    }

    renderBenchTab(ctx, sel) {
        // Row 1: Care Buttons (y: 278..304)
        if (sel.dead) {
            drawPS1Button(ctx, 8, 278, W - 16, 26, 'CLEAR WITHERED POT', { bg: '#5c2424', hi: '#e86a6a' });
            this.addHit(8, 278, W - 16, 26, () => this.clearDeadPlant());
        } else {
            drawPS1Button(ctx, 8, 278, 72, 26, 'WATER', { bg: '#253f47', hi: '#6ec4e8' });
            this.addHit(8, 278, 72, 26, () => this.waterSelected());

            if (sel.dna.plantType === 'carnivore') {
                const bugs = this.inventory.bug_food || 0;
                drawPS1Button(ctx, 84, 278, 76, 26, `FEED X${bugs}`, { bg: '#4f2929', hi: '#e88b6a', disabled: bugs <= 0 });
                this.addHit(84, 278, 76, 26, () => this.feedSelected());
            } else {
                const adj = this.getAdjacencyBonuses(sel);
                const bonusTxt = adj.growthBoost ? '+SPD' : (adj.attractsFlies ? 'FLIES' : 'NO ADJ');
                drawPS1Box(ctx, 84, 278, 76, 26, '#1b1612', adj.growthBoost ? '#78d4a2' : '#42382e');
                drawPixelText(ctx, bonusTxt, 122, 288, adj.growthBoost ? '#78d4a2' : '#857b6a', 1, 'center');
            }

            const growCount = this.inventory.growth_serum || 0;
            drawPS1Button(ctx, 164, 278, 86, 26, `SERUM X${growCount}`, {
                bg: '#24402d', hi: '#78d4a2', disabled: growCount <= 0 || sel.growth >= 0.99
            });
            this.addHit(164, 278, 86, 26, () => this.useGrowthSerum());

            drawPS1Button(ctx, 254, 278, 58, 26, sel.locked ? '*LOCK' : 'LOCK', {
                bg: sel.locked ? '#5c491e' : '#2b241d',
                hi: sel.locked ? '#ffd66b' : '#6e5e4d',
                textCol: sel.locked ? '#ffd66b' : '#bfb49d'
            });
            this.addHit(254, 278, 58, 26, () => {
                sel.locked = !sel.locked;
                this.audio.playClick();
                this.showToast(sel.locked ? 'LOCKED (PROTECTED FROM SALE)' : 'UNLOCKED');
                this.saveState();
            });
        }

        // Row 2: Crossing Table (tap Parent A or B to pick directly from the Wooden Shelf!)
        drawPS1Box(ctx, 8, 310, W - 16, 126, '#1b1612', '#5c4e40');
        drawPixelText(ctx, 'CROSS TABLE (TAP A OR B TO PICK FROM SHELF)', 15, 317, '#e6c982');

        const pA = this.getPlant(this.parentAId);
        const pB = this.getPlant(this.parentBId);

        drawPS1Box(ctx, 15, 330, 136, 40, '#26211a', '#82bf75');
        drawPixelText(ctx, `A: ${pA.name.slice(0, 14)}`, 21, 336, '#a8e09b');
        drawPixelText(ctx, pA.dead ? 'DEAD' : (pA.growth >= 0.99 ? `GEN ${pA.gen} READY` : `GROW ${Math.floor(pA.growth * 100)}%`), 21, 348, pA.growth >= 0.99 && !pA.dead ? '#d8ceb4' : '#ff94b2');
        drawPixelText(ctx, '[CHANGE ON SHELF]', 21, 359, '#82bf75');
        this.addHit(15, 330, 136, 40, () => {
            this.tab = 'shelf';
            this.shelfMode = 'pickA';
            this.audio.playClick();
            this.showToast('TAP ANY SHELF POT FOR PARENT A');
        });

        drawPixelText(ctx, 'X', 160, 346, '#e6c982', 1, 'center');

        drawPS1Box(ctx, 169, 330, 136, 40, '#26211a', '#cf7ea8');
        drawPixelText(ctx, `B: ${pB.name.slice(0, 14)}`, 175, 336, '#f2a2cc');
        drawPixelText(ctx, pB.dead ? 'DEAD' : (pB.growth >= 0.99 ? `GEN ${pB.gen} READY` : `GROW ${Math.floor(pB.growth * 100)}%`), 175, 348, pB.growth >= 0.99 && !pB.dead ? '#d8ceb4' : '#ff94b2');
        drawPixelText(ctx, '[CHANGE ON SHELF]', 175, 359, '#cf7ea8');
        this.addHit(169, 330, 136, 40, () => {
            this.tab = 'shelf';
            this.shelfMode = 'pickB';
            this.audio.playClick();
            this.showToast('TAP ANY SHELF POT FOR PARENT B');
        });

        // Serum Catalyst Selector
        const curSerumObj = SERUMS.find(s => s.id === this.selectedCrossSerum);
        const serumLabel = curSerumObj
            ? `CATALYST: ${curSerumObj.short} (X${this.inventory[curSerumObj.id] || 0})`
            : 'CATALYST: NONE (TAP TO ADD SERUM)';
        drawPS1Button(ctx, 15, 378, 290, 22, serumLabel, {
            bg: curSerumObj ? '#332440' : '#26201a',
            hi: curSerumObj ? curSerumObj.color : '#6e5e4d',
            textCol: curSerumObj ? curSerumObj.color : '#bfb49d'
        });
        this.addHit(15, 378, 290, 22, () => this.cycleCrossSerum());

        const pTypeInfo = PLANT_TYPES[sel.dna.plantType] || PLANT_TYPES.herb;
        drawPixelText(ctx, pTypeInfo.bonus, 160, 408, pTypeInfo.color, 1, 'center');
        drawPixelText(ctx, `DROUGHT RES:${Math.round((sel.dna.droughtResist ?? 0.45) * 100)}%  MAX H2O:${sel.dna.overwaterLimit || 92}%`, 160, 421, '#a79e8c', 1, 'center');

        // Big CROSS POLLINATE Button (y: 444..480)
        const canCross = pA.id !== pB.id && !pA.dead && !pB.dead && pA.growth >= 0.99 && pB.growth >= 0.99 && this.plants.length < MAX_SHELF;
        drawPS1Button(ctx, 8, 444, W - 16, 36, 'CROSS POLLINATE', {
            bg: '#8a5919', hi: '#ffd66b', textCol: '#fff7e0', disabled: !canCross
        });
        this.addHit(8, 444, W - 16, 36, () => this.startCross());

        drawPixelText(ctx, 'MOVE PLANTS ON SHELF FOR ADJACENCY BONUSES!', 160, 492, '#998e7a', 1, 'center');
        drawPixelText(ctx, 'NECTAR FEEDS CARNIVORES - MYCELIUM SPEEDS GROW', 160, 504, '#7d7464', 1, 'center');
    }

    // =========================================================================
    // ACTUAL PS1 WOODEN GREENHOUSE SHELF (with Parent Picking & Move/Adjacency!)
    // =========================================================================
    renderShelfTab(ctx) {
        // Mode buttons along top of shelf (y: 274..294)
        const modes = [
            { id: 'inspect', label: 'VIEW' },
            { id: 'care',    label: 'CARE',  col: '#6ec4e8' },
            { id: 'pickA',   label: 'A',     col: '#82bf75' },
            { id: 'pickB',   label: 'B',     col: '#cf7ea8' },
            { id: 'move',    label: 'MOVE',  col: '#ffd66b' }
        ];
        modes.forEach((m, i) => {
            const mx = 8 + i * 61;
            drawPS1Button(ctx, mx, 274, 59, 20, m.label, {
                active: this.shelfMode === m.id,
                hi: m.col || '#7d6b56',
                textCol: this.shelfMode === m.id ? '#fff7e0' : (m.col || '#d8ceb4')
            });
            this.addHit(mx, 274, 59, 20, () => {
                this.shelfMode = m.id;
                this.moveSourceSlot = -1;
                this.audio.playClick();
                if (m.id === 'care') this.showToast('TAP POTS TO QUICK WATER/FEED!');
            });
        });

        // Draw actual wooden greenhouse bookcase backing & side posts (y: 298..514)
        ctx.fillStyle = '#1b140f'; // Dark shadowed back of shelf
        ctx.fillRect(10, 298, W - 20, 214);
        // Left & Right thick vertical wooden posts
        ctx.fillStyle = '#5c3c23';
        ctx.fillRect(4, 298, 8, 216);
        ctx.fillRect(W - 12, 298, 8, 216);
        ctx.fillStyle = '#785032';
        ctx.fillRect(5, 298, 2, 216);
        ctx.fillRect(W - 11, 298, 2, 216);

        const rowH = 70;
        const cellW = 72;

        for (let r = 0; r < ROWS; r++) {
            const plankY = 298 + (r + 1) * rowH - 8;
            // Under-shelf shadow on back wall
            ctx.fillStyle = '#120d09';
            ctx.fillRect(12, 298 + r * rowH, W - 24, 6);

            // Render 4 pots sitting ON this wooden plank
            for (let c = 0; c < COLS; c++) {
                const slot = r * COLS + c;
                const x = 14 + c * (cellW + 2);
                const y = 300 + r * rowH;
                const p = this.getPlantAtSlot(slot);

                const isMoveSrc = this.shelfMode === 'move' && this.moveSourceSlot === slot;
                if (isMoveSrc) {
                    ctx.fillStyle = 'rgba(255, 214, 107, 0.22)';
                    ctx.fillRect(x, y, cellW, rowH - 9);
                }

                if (p) {
                    const isSel = p.id === this.selectedId;
                    if (isSel) {
                        ctx.strokeStyle = '#ffd66b';
                        ctx.strokeRect(x + 0.5, y + 0.5, cellW - 1, rowH - 10);
                    }
                    // Render mini 3D pot sitting right on the wooden shelf!
                    this.renderer.renderInViewport(p, 0.45 + slot * 0.4, 0.22, this.time, x + 2, y + 2, cellW - 4, 52, { isThumb: true });

                    // Status badges on pot
                    drawPixelText(ctx, `G${p.gen}`, x + 4, y + 4, '#ffd66b');
                    if (p.locked) drawPixelText(ctx, '*', x + 4, y + 13, '#ffd66b');
                    if (p.id === this.parentAId) drawPixelText(ctx, 'A', x + cellW - 10, y + 4, '#82bf75');
                    if (p.id === this.parentBId) drawPixelText(ctx, 'B', x + cellW - 10, y + 13, '#f2a2cc');

                    // Care / Adjacency alert dot
                    const adj = this.getAdjacencyBonuses(p);
                    if (p.dead) {
                        drawPixelText(ctx, 'DEAD', x + cellW / 2, y + 44, '#ff6b6b', 1, 'center');
                    } else if (p.hydration > (p.dna.overwaterLimit || 92)) {
                        drawPixelText(ctx, 'ROT!', x + cellW / 2, y + 44, '#ff6b6b', 1, 'center');
                    } else if (p.hydration < 18) {
                        drawPixelText(ctx, 'DRY!', x + cellW / 2, y + 44, '#e6a86a', 1, 'center');
                    } else if (p.dna.plantType === 'carnivore' && (p.hunger ?? 80) < 20) {
                        drawPixelText(ctx, 'FEED', x + cellW / 2, y + 44, '#e88b6a', 1, 'center');
                    } else if (adj.growthBoost) {
                        drawPixelText(ctx, '+SPD', x + 4, y + 44, '#78d4a2');
                    } else if (p.dna.plantType === 'nectar') {
                        drawPixelText(ctx, 'FLY', x + 4, y + 44, '#ffd66b');
                    } else if (p.dna.plantType === 'mycelium') {
                        drawPixelText(ctx, 'MYC', x + 4, y + 44, '#c98aff');
                    } else if (p.dna.plantType === 'pollinator') {
                        drawPixelText(ctx, 'POL', x + 4, y + 44, '#78d4e8');
                    }

                    // Tiny growth bar on shelf if sprouting
                    if (!p.dead && p.growth < 0.99) {
                        ctx.fillStyle = '#120e0a';
                        ctx.fillRect(x + 6, y + 54, cellW - 12, 4);
                        ctx.fillStyle = '#5eb878';
                        ctx.fillRect(x + 7, y + 55, Math.floor((cellW - 14) * p.growth), 2);
                    }
                } else if (this.shelfMode === 'move' && this.moveSourceSlot >= 0) {
                    drawPixelText(ctx, 'PLACE', x + cellW / 2, y + 26, '#ffd66b', 1, 'center');
                }

                // Hitbox for slot
                this.addHit(x, y, cellW, rowH - 8, () => this.onShelfSlotTap(slot));
            }

            // Thick PS1 Wooden Shelf Plank!
            ctx.fillStyle = '#855a37';
            ctx.fillRect(10, plankY, W - 20, 2);
            ctx.fillStyle = '#634025';
            ctx.fillRect(10, plankY + 2, W - 20, 5);
            ctx.fillStyle = '#3b2414';
            ctx.fillRect(10, plankY + 7, W - 20, 2);
        }

        // Living Adjacency Visuals across the Wooden Shelf!
        const slotCenter = (s) => ({
            x: 14 + (s % COLS) * (cellW + 2) + cellW / 2,
            y: 300 + Math.floor(s / COLS) * rowH + 34
        });
        for (const p of this.plants) {
            if (p.dead) continue;
            const c0 = slotCenter(p.slot);
            const adjSlots = this.getAdjacentSlots(p.slot);
            if (p.dna.plantType === 'mycelium') {
                // Glowing fungal root threads creeping along shelf to neighbors!
                ctx.fillStyle = Math.sin(this.time * 4) > 0 ? '#c98aff' : '#78d4a2';
                for (const ns of adjSlots) {
                    const n = this.getPlantAtSlot(ns);
                    if (!n || n.dead) continue;
                    const c1 = slotCenter(ns);
                    for (let k = 1; k <= 5; k++) {
                        const t = k / 6;
                        const rx = Math.round(c0.x + (c1.x - c0.x) * t);
                        const ry = Math.round(c0.y + (c1.y - c0.y) * t + 16 + Math.sin(this.time * 3 + k) * 2);
                        ctx.fillRect(rx, ry, 2, 2);
                    }
                }
            } else if (p.dna.plantType === 'nectar') {
                // Animated buzzing pixel flies flying from Nectar -> adjacent Carnivore!
                for (const ns of adjSlots) {
                    const n = this.getPlantAtSlot(ns);
                    if (!n || n.dead || n.dna.plantType !== 'carnivore') continue;
                    const c1 = slotCenter(ns);
                    const prog = (this.time * 0.75 + p.slot * 0.3) % 1;
                    const fx = Math.round(c0.x + (c1.x - c0.x) * prog);
                    const fy = Math.round(c0.y + (c1.y - c0.y) * prog - Math.sin(prog * Math.PI) * 14);
                    ctx.fillStyle = '#14100d';
                    ctx.fillRect(fx, fy, 2, 2);
                    ctx.fillStyle = '#ffd66b';
                    ctx.fillRect(fx - 1, fy - 1, 1, 1);
                }
            } else if (p.dna.plantType === 'pollinator') {
                // Drifting golden pollen motes around pollinator!
                ctx.fillStyle = '#ffd66b';
                for (let m = 0; m < 3; m++) {
                    const a = this.time * 1.8 + m * 2.1 + p.slot;
                    ctx.fillRect(Math.round(c0.x + Math.cos(a) * 22), Math.round(c0.y + Math.sin(a) * 14), 2, 2);
                }
            }
        }
    }

    onShelfSlotTap(slot) {
        const p = this.getPlantAtSlot(slot);
        if (this.shelfMode === 'care') {
            if (!p) return;
            this.selectedId = p.id;
            if (p.dead) {
                this.clearDeadPlant();
            } else if (p.dna.plantType === 'carnivore' && (p.hunger ?? 80) < 55 && (this.inventory.bug_food || 0) > 0) {
                this.feedSelected();
            } else {
                this.waterSelected();
            }
            return;
        }
        if (this.shelfMode === 'move') {
            if (this.moveSourceSlot < 0) {
                if (!p) return;
                this.moveSourceSlot = slot;
                this.audio.playClick();
                this.showToast('TAP DESTINATION SLOT');
            } else {
                const srcPlant = this.getPlantAtSlot(this.moveSourceSlot);
                if (srcPlant) {
                    if (p) p.slot = this.moveSourceSlot;
                    srcPlant.slot = slot;
                    this.audio.playPotSelect();
                    this.showToast('MOVED POT ON SHELF!');
                    this.saveState();
                }
                this.moveSourceSlot = -1;
            }
            return;
        }

        if (!p) return;
        this.selectedId = p.id;
        this.autoSpin = true;

        if (this.shelfMode === 'pickA') {
            if (p.id === this.parentBId) {
                this.showToast('ALREADY PARENT B! PICK ANOTHER');
                this.audio.playClick();
                return;
            }
            this.parentAId = p.id;
            this.shelfMode = 'inspect';
            this.tab = 'bench';
            this.audio.playPotSelect();
            this.showToast(`PARENT A: ${p.name}`);
        } else if (this.shelfMode === 'pickB') {
            if (p.id === this.parentAId) {
                this.showToast('ALREADY PARENT A! PICK ANOTHER');
                this.audio.playClick();
                return;
            }
            this.parentBId = p.id;
            this.shelfMode = 'inspect';
            this.tab = 'bench';
            this.audio.playPotSelect();
            this.showToast(`PARENT B: ${p.name}`);
        } else {
            this.audio.playPotSelect();
        }
        this.saveState();
    }

    // =========================================================================
    // STOREFRONT TAB (Multiple Customer Orders + 8 Apothecary Items)
    // =========================================================================
    renderShopTab(ctx, sel) {
        drawPixelText(ctx, 'CUSTOMER ORDERS (TAP TO SELL SELECTED)', 8, 276, '#e6c982');
        drawPS1Button(ctx, 256, 273, 56, 14, 'NEW', { bg: '#362d24', hi: '#8a7964' });
        this.addHit(256, 273, 56, 14, () => {
            this.orders = [this.rollOrder(), this.rollOrder()];
            this.audio.playClick();
        });

        const baseVal = getPlantValue(sel);
        this.orders.forEach((ord, idx) => {
            const ox = 8 + idx * 154;
            const oy = 290;
            const ow = 150, oh = 64;
            const matched = ord.match(sel);
            const offer = matched ? Math.round(baseVal * (1 + ord.bonus)) : baseVal;

            drawPS1Box(ctx, ox, oy, ow, oh, matched ? '#223827' : '#1b1612', this.activeOrderIdx === idx ? '#ffd66b' : (matched ? '#78d4a2' : '#6e5e4d'));
            drawPixelText(ctx, ord.who, ox + 6, oy + 6, '#ffd66b');
            drawPixelText(ctx, ord.req, ox + 6, oy + 18, matched ? '#78d4a2' : '#d8ceb4');
            this.addHit(ox, oy, ow, 32, () => {
                this.activeOrderIdx = idx;
                this.npcTalkTimer = 2.4;
                this.audio.playClick();
            });
            drawPS1Button(ctx, ox + 6, oy + 34, ow - 12, 23, matched ? `SELL ${offer}G!` : `SELL ${offer}G`, {
                bg: matched ? '#2c5434' : '#4f351c',
                hi: matched ? '#82e09b' : '#e6c982',
                disabled: this.plants.length <= 2
            });
            this.addHit(ox + 6, oy + 34, ow - 12, 23, () => this.sellToOrder(idx));
        });

        // Apothecary Shop (2 pages of 4 items so buttons stay chunky & mobile-friendly!)
        drawPixelText(ctx, 'APOTHECARY SUPPLIES', 8, 362, '#e6c982');
        drawPS1Button(ctx, 206, 358, 50, 16, 'PG 1', { active: this.shopPage === 0 });
        this.addHit(206, 358, 50, 16, () => { this.shopPage = 0; this.audio.playClick(); });
        drawPS1Button(ctx, 260, 358, 52, 16, 'PG 2', { active: this.shopPage === 1 });
        this.addHit(260, 358, 52, 16, () => { this.shopPage = 1; this.audio.playClick(); });

        const pageItems = SERUMS.slice(this.shopPage * 4, this.shopPage * 4 + 4);
        pageItems.forEach((s, idx) => {
            const col = idx % 2;
            const row = Math.floor(idx / 2);
            const bx = 8 + col * 154;
            const by = 378 + row * 66;
            const bw = 150, bh = 62;
            const owned = this.inventory[s.id] || 0;
            const canBuy = this.coins >= s.price;

            drawPS1Box(ctx, bx, by, bw, bh, canBuy ? '#29221c' : '#1a1613', canBuy ? s.color : '#42382e');
            drawPixelText(ctx, s.name, bx + 6, by + 6, s.color);
            drawPixelText(ctx, `X${owned}`, bx + bw - 6, by + 6, '#cfc4a4', 1, 'right');
            drawPixelText(ctx, s.desc.slice(0, 22), bx + 6, by + 19, '#b5aa95');
            drawPS1Button(ctx, bx + 6, by + 34, bw - 12, 21, `BUY ${s.price}G`, {
                bg: canBuy ? '#4a3820' : '#201c18',
                hi: canBuy ? '#ffd66b' : '#42382e',
                disabled: !canBuy
            });
            this.addHit(bx, by, bw, bh, () => this.buySerum(s));
        });
    }

    renderDnaTab(ctx, sel) {
        const totalTraits = Object.keys(PLANT_TYPES).length + BLOOM_TYPES.length + LEAF_TYPES.length + POT_SHAPES.length + ORBITER_TYPES.length + SILHOUETTES.length;
        // Sub-tab toggle: GENOME | HERBARIUM LOG
        drawPS1Button(ctx, 8, 274, 148, 18, 'PLANT GENOME', { active: this.dnaSubTab === 'genome' });
        this.addHit(8, 274, 148, 18, () => { this.dnaSubTab = 'genome'; this.audio.playClick(); });
        drawPS1Button(ctx, 162, 274, 150, 18, `LOG ${this.discovered.size}/${totalTraits}`, { active: this.dnaSubTab === 'log', hi: '#ffd66b' });
        this.addHit(162, 274, 150, 18, () => { this.dnaSubTab = 'log'; this.audio.playClick(); });

        if (this.dnaSubTab === 'log') {
            this.renderHerbariumLog(ctx);
            return;
        }

        const d = sel.dna;
        const weird = getWeirdnessScore(d);
        const pt = PLANT_TYPES[d.plantType] || PLANT_TYPES.herb;
        drawPixelText(ctx, `${sel.name} (W:${weird})`, 10, 296, '#e6c982');
        drawPixelText(ctx, `${pt.label} / ${(d.silhouette || 'upright').toUpperCase()}`, 10, 307, pt.color);

        const pairs = [
            ['DROUGHT', `${Math.round((d.droughtResist ?? 0.45) * 100)}%`],
            ['MAX H2O', `${d.overwaterLimit || 92}%`],
            ['DEPTH', d.branchDepth],
            ['SYMMETRY', `${d.symmetry}X`],
            ['SPREAD', d.branchSpread.toFixed(2)],
            ['TWIST', d.branchTwist.toFixed(2)],
            ['CURVE', d.branchCurvature.toFixed(2)],
            ['HEIGHT', d.stemHeight.toFixed(2)],
            ['FLOAT', d.floatingGap > 0.03 ? d.floatingGap.toFixed(2) : 'NONE'],
            ['LEAF', d.leafType.slice(0, 8)],
            ['LEAF HUE', `${Math.round(d.leafHue)}`],
            ['VARIEG', `${Math.round(d.variegation * 100)}%`],
            ['BLOOM', d.bloomType.replace('_', ' ').slice(0, 8)],
            ['PETALS', d.petalCount],
            ['GLOW', `${Math.round(d.bloomGlow * 100)}%`],
            ['CHROMA', `${Math.round(d.chromaticShift * 100)}%`],
            ['ORBITER', d.orbiter.replace('_', ' ').slice(0, 8)],
            ['POT', d.potShape.replace('_', ' ').slice(0, 8)]
        ];

        pairs.forEach(([k, v], idx) => {
            const col = idx % 2;
            const row = Math.floor(idx / 2);
            const x = 8 + col * 154;
            const y = 320 + row * 21;
            drawPS1Box(ctx, x, y, 150, 19, '#1b1612', '#42382e');
            drawPixelText(ctx, k, x + 5, y + 6, '#998e7a');
            drawPixelText(ctx, String(v), x + 145, y + 6, '#efe7d6', 1, 'right');
        });
    }

    renderHerbariumLog(ctx) {
        const categories = [
            { title: 'PLANT TYPES (+15G EACH)', prefix: 'type:', list: Object.keys(PLANT_TYPES) },
            { title: 'BLOOMS & ODDITIES',       prefix: 'bloom:', list: BLOOM_TYPES },
            { title: 'LEAVES & FORMS',          prefix: 'leaf:', list: LEAF_TYPES },
            { title: 'POTS, ORBITERS & SHAPES', prefix: 'pot:',  list: POT_SHAPES, extra: [
                ...ORBITER_TYPES.map(o => ['orb:' + o, o]),
                ...SILHOUETTES.map(s => ['sil:' + s, s])
            ] }
        ];
        const cat = categories[this.logPage % categories.length];
        drawPixelText(ctx, cat.title, 10, 298, '#ffd66b');
        drawPS1Button(ctx, 242, 294, 70, 16, `PG ${this.logPage + 1}/4`, { active: true });
        this.addHit(242, 294, 70, 16, () => {
            this.logPage = (this.logPage + 1) % categories.length;
            this.audio.playClick();
        });

        const entries = cat.list.map(x => [cat.prefix + x, x]).concat(cat.extra || []);
        entries.forEach(([key, label], idx) => {
            const col = idx % 2;
            const row = Math.floor(idx / 2);
            const x = 8 + col * 154;
            const y = 316 + row * 22;
            if (y > 496) return;
            const found = this.discovered.has(key);
            drawPS1Box(ctx, x, y, 150, 20, found ? '#233326' : '#181410', found ? '#78d4a2' : '#3a3128');
            drawPixelText(ctx, found ? label.replace('_', ' ') : '???', x + 75, y + 6, found ? '#e6ffd9' : '#63594d', 1, 'center');
        });
    }

    renderSeedlingModal(ctx) {
        ctx.fillStyle = 'rgba(12, 9, 7, 0.84)';
        ctx.fillRect(0, 0, W, H);
        drawPS1Box(ctx, 10, 114, W - 20, 272, '#241e19', '#e6c982', '#0d0a08');
        const newGen = this.pendingSeedlings[0].gen;
        drawPixelText(ctx, `GEN ${newGen} SEEDLINGS SPROUTED!`, W / 2, 126, '#ffd66b', 1, 'center');
        drawPixelText(ctx, 'TAP ONE TO POT ON YOUR SHELF', W / 2, 139, '#cfc4a4', 1, 'center');

        this.pendingSeedlings.forEach((child, i) => {
            const cw = 92, ch = 176;
            const cx = 18 + i * 96;
            const cy = 156;
            const tier = getTier(child.gen);
            const pt = PLANT_TYPES[child.dna.plantType] || PLANT_TYPES.herb;

            drawPS1Box(ctx, cx, cy, cw, ch, '#1b1612', tier.color);
            this.renderer.renderInViewport(
                { ...child, growth: 1.0 }, this.time * 0.9 + i, 0.24, this.time,
                cx + 4, cy + 4, cw - 8, 96, { isThumb: true }
            );
            drawPixelText(ctx, child.name.split(' ')[0].slice(0, 12), cx + cw / 2, cy + 106, tier.color, 1, 'center');
            drawPixelText(ctx, (child.name.split(' ')[1] || '').slice(0, 12), cx + cw / 2, cy + 117, '#fff7e0', 1, 'center');
            drawPixelText(ctx, pt.label, cx + cw / 2, cy + 132, pt.color, 1, 'center');
            drawPixelText(ctx, child.dna.bloomType.replace('_', ' ').slice(0, 12), cx + cw / 2, cy + 144, '#bfb49d', 1, 'center');
            drawPixelText(ctx, `W:${getWeirdnessScore(child.dna)}`, cx + cw / 2, cy + 157, '#ffd66b', 1, 'center');

            this.addHit(cx, cy, cw, ch, () => this.pickSeedling(child));
        });

        drawPS1Button(ctx, 100, 348, 120, 24, 'CANCEL', { bg: '#472525', hi: '#a85252' });
        this.addHit(100, 348, 120, 24, () => { this.pendingSeedlings = null; this.audio.playClick(); });
    }
}

window.addEventListener('DOMContentLoaded', () => {
    window.game = new PS1GreenhouseGame();
});
