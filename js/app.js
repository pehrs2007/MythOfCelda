// POTTERY & POLLEN — All-In-One Unified PS1 Canvas Greenhouse & Storefront
import {
    createStarterPlants, crossPlants, getTier, getWeirdnessScore,
    getPlantValue, SERUMS
} from './genetics.js';
import { PS1Renderer, applyPS1PostProcess } from './ps1renderer.js';
import { drawPixelText, drawPS1Box, drawPS1Button } from './pixelfont.js';
import { CozyAudio } from './cozyaudio.js';

const W = 320;
const H = 520;
const SAVE_KEY = 'pottery_pollen_ps1_v2';
const MAX_SHELF = 12;

const CUSTOMERS = [
    { name: 'HERBALIST MABEL', text: 'SEEKING ANY MATURE PLANT',     bonus: 0.25, match: (p) => p.growth >= 0.99 },
    { name: 'CURIO DEALER',    text: 'WANTS GEN 2+ SPECIMEN (+45%)', bonus: 0.45, match: (p) => p.gen >= 2 },
    { name: 'NIGHT APOTHECARY',text: 'WANTS GLOWING BLOOM (+60%)',   bonus: 0.60, match: (p) => p.dna.bloomGlow > 0.25 || p.dna.bloomType === 'lantern' || p.dna.bloomType === 'mushroom' },
    { name: 'THE WATCHER',     text: 'WANTS EYE MUTATION (+80%)',    bonus: 0.80, match: (p) => p.dna.bloomType === 'eye' },
    { name: 'STARGAZER',       text: 'WANTS ASTRAL/ORBITER (+75%)',  bonus: 0.75, match: (p) => p.dna.orbiter !== 'none' || p.dna.floatingGap > 0.04 },
    { name: 'ROYAL POTTER',    text: 'WANTS RARE POT SHAPE (+65%)',  bonus: 0.65, match: (p) => ['chalice', 'hex_crystal', 'floating_stone'].includes(p.dna.potShape) }
];

class PS1GreenhouseGame {
    constructor() {
        this.canvas = document.getElementById('screen');
        this.ctx = this.canvas.getContext('2d', { willReadFrequently: true });
        this.renderer = new PS1Renderer(this.canvas);
        this.audio = new CozyAudio();

        this.enableDither = true;
        this.tab = 'bench'; // 'bench' | 'shelf' | 'shop' | 'dna'
        this.plants = [];
        this.selectedId = null;
        this.parentAId = null;
        this.parentBId = null;
        this.coins = 35;
        this.inventory = {
            growth_serum: 1,
            fey_pollen: 1,
            ocular_dew: 0,
            astral_elixir: 0,
            prismatic_tonic: 0,
            relic_clay: 0
        };
        this.selectedCrossSerum = null; // null or serum id
        this.customer = this.rollCustomer();

        this.pendingSeedlings = null; // array of 3 plants when picking
        this.hitboxes = []; // rebuilt each frame: { x, y, w, h, fn }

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
        this.bindPointer();
        requestAnimationFrame((t) => this.loop(t));
    }

    rollCustomer() {
        const genMax = this.plants.length ? Math.max(...this.plants.map(p => p.gen)) : 0;
        const pool = genMax < 2 ? CUSTOMERS.slice(0, 3) : CUSTOMERS;
        return pool[Math.floor(Math.random() * pool.length)];
    }

    loadState() {
        try {
            const raw = localStorage.getItem(SAVE_KEY);
            if (raw) {
                const d = JSON.parse(raw);
                if (Array.isArray(d.plants) && d.plants.length > 0) {
                    this.plants = d.plants;
                    this.selectedId = d.selectedId || this.plants[0].id;
                    this.parentAId = d.parentAId || this.plants[0].id;
                    this.parentBId = d.parentBId || (this.plants[1] ? this.plants[1].id : this.plants[0].id);
                    this.coins = typeof d.coins === 'number' ? d.coins : 35;
                    if (d.inventory) this.inventory = { ...this.inventory, ...d.inventory };
                    return;
                }
            }
        } catch (_) {}
        this.plants = createStarterPlants();
        this.selectedId = this.plants[0].id;
        this.parentAId = this.plants[0].id;
        this.parentBId = this.plants[1].id;
    }

    saveState() {
        try {
            localStorage.setItem(SAVE_KEY, JSON.stringify({
                plants: this.plants,
                selectedId: this.selectedId,
                parentAId: this.parentAId,
                parentBId: this.parentBId,
                coins: this.coins,
                inventory: this.inventory
            }));
        } catch (_) {}
    }

    getPlant(id) {
        return this.plants.find(p => p.id === id) || this.plants[0];
    }

    getSelected() {
        return this.getPlant(this.selectedId);
    }

    showToast(msg) {
        this.toast = msg.toUpperCase();
        this.toastTimer = 2.6;
    }

    // =========================================================================
    // POINTER / TOUCH HANDLING ON UNIFIED CANVAS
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

            // Only start 3D stage drag if inside 3D viewport and no modal open
            if (!this.pendingSeedlings && pt.y >= 22 && pt.y <= 246) {
                draggingStage = true;
                this.autoSpin = false;
            }
        });

        this.canvas.addEventListener('pointermove', (e) => {
            if (!draggingStage) return;
            const pt = this.canvasCoords(e);
            const dx = pt.x - lastX;
            const dy = pt.y - lastY;
            lastX = pt.x;
            lastY = pt.y;
            this.rotY += dx * 0.024;
            this.tiltX = Math.max(-0.22, Math.min(0.85, this.tiltX + dy * 0.015));
        });

        const endPointer = (e) => {
            const pt = this.canvasCoords(e);
            const moved = Math.hypot(pt.x - downX, pt.y - downY);
            draggingStage = false;
            if (moved < 8) {
                // Click / Tap hit-test (reverse order so top overlays catch first)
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

    addHit(x, y, w, h, fn) {
        this.hitboxes.push({ x, y, w, h, fn });
    }

    // =========================================================================
    // GAME ACTIONS (Water, Growth Serum, Cross, Sell, Buy)
    // =========================================================================
    waterSelected() {
        const p = this.getSelected();
        if (this.waterCooldown > 0) return;
        this.waterCooldown = 1.6;
        this.audio.playWater();
        for (let i = 0; i < 10; i++) {
            this.waterDrops.push({
                x: 135 + Math.random() * 50,
                y: 80 + Math.random() * 35,
                vy: 45 + Math.random() * 45,
                life: 0.75
            });
        }
        if (p.growth < 1.0) {
            p.growth = Math.min(1.0, p.growth + 0.22);
            this.showToast(p.growth >= 1.0 ? `${p.name} BLOOMED!` : `WATERED! GROWING FASTER`);
        } else {
            this.showToast(`WATERED ${p.name}`);
        }
        this.saveState();
    }

    useGrowthSerum() {
        const p = this.getSelected();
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

    cycleCrossSerum() {
        const crossSerums = SERUMS.filter(s => s.kind === 'cross' && (this.inventory[s.id] || 0) > 0);
        const opts = [null, ...crossSerums.map(s => s.id)];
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
        if (pA.growth < 0.99 || pB.growth < 0.99) {
            this.showToast('WAIT FOR PARENTS TO MATURE!');
            return;
        }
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

    pickSeedling(child) {
        child.growth = 0.08; // Starts as tiny sprout with real cozy growth delay!
        this.plants.unshift(child);
        this.selectedId = child.id;
        this.pendingSeedlings = null;
        this.autoSpin = true;
        this.tab = 'bench';
        this.audio.playWater();
        this.showToast(`POTTED ${child.name} - GROWING...`);
        this.saveState();
    }

    sellSelected() {
        if (this.plants.length <= 2) {
            this.showToast('KEEP AT LEAST 2 PLANTS TO BREED!');
            return;
        }
        const p = this.getSelected();
        const baseVal = getPlantValue(p);
        const matched = this.customer.match(p);
        const earned = matched ? Math.round(baseVal * (1 + this.customer.bonus)) : baseVal;

        this.coins += earned;
        this.plants = this.plants.filter(x => x.id !== p.id);
        this.selectedId = this.plants[0].id;
        if (this.parentAId === p.id) this.parentAId = this.plants[0].id;
        if (this.parentBId === p.id) this.parentBId = this.plants[1] ? this.plants[1].id : this.plants[0].id;
        this.customer = this.rollCustomer();
        this.audio.playCoin();
        this.showToast(matched ? `BONUS SALE! +${earned}G` : `SOLD FOR +${earned}G`);
        this.saveState();
    }

    buySerum(serum) {
        if (this.coins < serum.price) {
            this.showToast('NOT ENOUGH GOLD!');
            return;
        }
        this.coins -= serum.price;
        this.inventory[serum.id] = (this.inventory[serum.id] || 0) + 1;
        this.audio.playCoin();
        this.showToast(`BOUGHT ${serum.short}!`);
        this.saveState();
    }

    // =========================================================================
    // MAIN LOOP & UNIFIED PS1 CANVAS RENDERING
    // =========================================================================
    loop(now) {
        const dt = Math.min(0.05, (now - this.lastFrame) / 1000);
        this.lastFrame = now;
        this.time += dt;

        // Real-time cozy growth delay for all sprouting plants!
        for (const p of this.plants) {
            if (p.growth < 1.0) {
                const dur = p.growDuration || 14;
                p.growth = Math.min(1.0, p.growth + dt / dur);
            }
        }
        if (this.waterCooldown > 0) this.waterCooldown -= dt;
        if (this.toastTimer > 0) this.toastTimer -= dt;
        for (let i = this.waterDrops.length - 1; i >= 0; i--) {
            const d = this.waterDrops[i];
            d.y += d.vy * dt;
            d.life -= dt;
            if (d.life <= 0) this.waterDrops.splice(i, 1);
        }
        if (this.autoSpin && !this.pendingSeedlings) this.rotY += dt * 0.34;

        this.renderFrame();
        requestAnimationFrame((t) => this.loop(t));
    }

    renderFrame() {
        const ctx = this.ctx;
        this.hitboxes = [];

        // Base background
        ctx.fillStyle = '#1b1612';
        ctx.fillRect(0, 0, W, H);

        // 1. TOP PS1 STATUS BAR (y: 0..22)
        drawPS1Box(ctx, 0, 0, W, 22, '#241e19', '#6e5e4d', '#0f0c09');
        drawPixelText(ctx, 'POTTERY & POLLEN', 6, 7, '#e6c982');
        drawPixelText(ctx, `${this.coins}G`, 224, 7, '#ffd66b', 1, 'right');

        drawPS1Button(ctx, 232, 3, 40, 16, 'CRT', { active: this.enableDither });
        this.addHit(232, 3, 40, 16, () => {
            this.enableDither = !this.enableDither;
            this.audio.playClick();
        });
        drawPS1Button(ctx, 275, 3, 41, 16, this.audio.muted ? 'OFF' : 'SND', { active: !this.audio.muted });
        this.addHit(275, 3, 41, 16, () => {
            this.audio.toggleMute();
        });

        // 2. 3D PS1 VIEWPORT (y: 22..246)
        const sel = this.getSelected();
        this.renderer.renderInViewport(sel, this.rotY, this.tiltX, this.time, 0, 22, W, 224, {
            isShop: this.tab === 'shop'
        });

        // Water drop particles
        ctx.fillStyle = '#8ad8f0';
        for (const d of this.waterDrops) {
            ctx.fillRect(Math.round(d.x), Math.round(d.y), 2, 4);
        }

        // Plant Nameplate Overlay inside 3D stage
        const tier = getTier(sel.gen);
        drawPixelText(ctx, sel.name, 8, 28, '#fff7e0');
        drawPixelText(ctx, sel.latin, 8, 38, '#cfc4a4');
        drawPixelText(ctx, `GEN ${sel.gen} ${tier.name}`, W - 8, 28, tier.color, 1, 'right');
        drawPixelText(ctx, `VAL ${getPlantValue(sel)}G`, W - 8, 38, '#ffd66b', 1, 'right');

        // Growth Delay Progress Bar (if still sprouting!)
        if (sel.growth < 0.99) {
            const pct = Math.floor(sel.growth * 100);
            drawPS1Box(ctx, 74, 222, 172, 18, '#1a1511', '#7d6b56');
            ctx.fillStyle = '#5eb878';
            ctx.fillRect(78, 226, Math.floor(164 * sel.growth), 10);
            drawPixelText(ctx, `GROWING ${pct}%`, 160, 228, '#fff7e0', 1, 'center');
        } else {
            drawPixelText(ctx, 'DRAG TO SPIN', W - 8, 234, '#d9ceb4', 1, 'right');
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
                this.audio.playClick();
            });
        });

        // 4. BOTTOM INTERACTIVE PANEL (y: 270..520)
        drawPS1Box(ctx, 0, 270, W, H - 270, '#221c17', '#5c4e40', '#0f0c09');

        if (this.tab === 'bench') this.renderBenchTab(ctx, sel);
        else if (this.tab === 'shelf') this.renderShelfTab(ctx);
        else if (this.tab === 'shop') this.renderShopTab(ctx, sel);
        else if (this.tab === 'dna') this.renderDnaTab(ctx, sel);

        // 5. SEEDLING PICKER OVERLAY (100% Canvas!)
        if (this.pendingSeedlings) {
            this.renderSeedlingModal(ctx);
        }

        // 6. TOAST BANNER
        if (this.toastTimer > 0 && this.toast) {
            drawPS1Box(ctx, 16, 200, W - 32, 20, '#1e1812', '#e6c982');
            drawPixelText(ctx, this.toast, W / 2, 207, '#fff6dc', 1, 'center');
        }

        // 7. UNIFIED FULL-SCREEN PS1 15-BIT BAYER DITHER + SCANLINE PASS!
        applyPS1PostProcess(ctx, W, H, this.enableDither);
    }

    renderBenchTab(ctx, sel) {
        // Row 1: Care & Parent Assignment (y: 278..306)
        const growCount = this.inventory.growth_serum || 0;
        drawPS1Button(ctx, 8, 278, 72, 26, 'WATER', { bg: '#253f47', hi: '#6ec4e8' });
        this.addHit(8, 278, 72, 26, () => this.waterSelected());

        drawPS1Button(ctx, 84, 278, 86, 26, `SERUM X${growCount}`, {
            bg: '#24402d', hi: '#78d4a2', disabled: growCount <= 0 || sel.growth >= 0.99
        });
        this.addHit(84, 278, 86, 26, () => this.useGrowthSerum());

        drawPS1Button(ctx, 174, 278, 66, 26, 'SET A', { bg: '#2c3d28', hi: '#82bf75', active: sel.id === this.parentAId });
        this.addHit(174, 278, 66, 26, () => {
            this.parentAId = sel.id;
            this.audio.playClick();
            this.showToast('ASSIGNED PARENT A');
            this.saveState();
        });

        drawPS1Button(ctx, 244, 278, 68, 26, 'SET B', { bg: '#45283a', hi: '#cf7ea8', active: sel.id === this.parentBId });
        this.addHit(244, 278, 68, 26, () => {
            this.parentBId = sel.id;
            this.audio.playClick();
            this.showToast('ASSIGNED PARENT B');
            this.saveState();
        });

        // Row 2: Crossing Table Box (y: 312..424)
        drawPS1Box(ctx, 8, 312, W - 16, 114, '#1b1612', '#5c4e40');
        drawPixelText(ctx, 'CROSS-POLLINATION TABLE', 16, 320, '#e6c982');

        const pA = this.getPlant(this.parentAId);
        const pB = this.getPlant(this.parentBId);

        drawPS1Box(ctx, 16, 334, 134, 34, '#241e19', '#82bf75');
        drawPixelText(ctx, `A: ${pA.name.slice(0, 15)}`, 22, 340, '#a8e09b');
        drawPixelText(ctx, pA.growth >= 0.99 ? `GEN ${pA.gen} MATURE` : `GROWING ${Math.floor(pA.growth * 100)}%`, 22, 353, pA.growth >= 0.99 ? '#d8ceb4' : '#ff94b2');

        drawPixelText(ctx, 'X', 160, 347, '#e6c982', 1, 'center');

        drawPS1Box(ctx, 170, 334, 134, 34, '#241e19', '#cf7ea8');
        drawPixelText(ctx, `B: ${pB.name.slice(0, 15)}`, 176, 340, '#f2a2cc');
        drawPixelText(ctx, pB.growth >= 0.99 ? `GEN ${pB.gen} MATURE` : `GROWING ${Math.floor(pB.growth * 100)}%`, 176, 353, pB.growth >= 0.99 ? '#d8ceb4' : '#ff94b2');

        // Special Fertilizer / Serum Catalyst Selector
        const curSerumObj = SERUMS.find(s => s.id === this.selectedCrossSerum);
        const serumLabel = curSerumObj
            ? `CATALYST: ${curSerumObj.short} (X${this.inventory[curSerumObj.id] || 0})`
            : 'CATALYST: NONE (TAP TO ADD)';
        drawPS1Button(ctx, 16, 376, 288, 22, serumLabel, {
            bg: curSerumObj ? '#332440' : '#26201a',
            hi: curSerumObj ? curSerumObj.color : '#6e5e4d',
            textCol: curSerumObj ? curSerumObj.color : '#bfb49d'
        });
        this.addHit(16, 376, 288, 22, () => this.cycleCrossSerum());

        // Hint line
        drawPixelText(ctx, 'BUY MUTAGEN SERUMS IN THE SHOP!', 160, 406, '#998e7a', 1, 'center');

        // Big CROSS POLLINATE Button (y: 434..472)
        const canCross = pA.growth >= 0.99 && pB.growth >= 0.99 && this.plants.length < MAX_SHELF;
        drawPS1Button(ctx, 8, 434, W - 16, 36, 'CROSS POLLINATE', {
            bg: '#8a5919', hi: '#ffd66b', textCol: '#fff7e0', disabled: !canCross
        });
        this.addHit(8, 434, W - 16, 36, () => this.startCross());

        // Quick Shelf Preview Bar at bottom (y: 478..512)
        drawPixelText(ctx, `SHELF: ${this.plants.length}/${MAX_SHELF}  -  MAX GEN: ${Math.max(...this.plants.map(p => p.gen))}`, 160, 488, '#a79e8c', 1, 'center');
        drawPixelText(ctx, 'RARE MUTATIONS ALSO OCCUR NATURALLY!', 160, 502, '#7d7464', 1, 'center');
    }

    renderShelfTab(ctx) {
        drawPixelText(ctx, `GREENHOUSE SHELF (${this.plants.length}/${MAX_SHELF}) - TAP TO INSPECT`, 10, 278, '#e6c982');
        const cols = 4;
        const cellW = 74, cellH = 72;
        for (let i = 0; i < MAX_SHELF; i++) {
            const c = i % cols;
            const r = Math.floor(i / cols);
            const x = 8 + c * (cellW + 3);
            const y = 292 + r * (cellH + 3);
            const p = this.plants[i];
            if (!p) {
                drawPS1Box(ctx, x, y, cellW, cellH, '#191511', '#362d24');
                drawPixelText(ctx, 'EMPTY', x + cellW / 2, y + 32, '#4d4338', 1, 'center', null);
                continue;
            }
            const isSel = p.id === this.selectedId;
            drawPS1Box(ctx, x, y, cellW, cellH, isSel ? '#362d21' : '#241e19', isSel ? '#ffd66b' : '#5c4e40');
            this.renderer.renderInViewport(p, 0.45 + i * 0.4, 0.22, this.time, x + 3, y + 3, cellW - 6, 48, { isThumb: true });

            // Badges
            drawPixelText(ctx, `G${p.gen}`, x + 5, y + 5, '#ffd66b');
            if (p.id === this.parentAId) drawPixelText(ctx, 'A', x + cellW - 11, y + 5, '#82bf75');
            if (p.id === this.parentBId) drawPixelText(ctx, 'B', x + cellW - 11, y + 14, '#f2a2cc');

            // Name or growth bar
            if (p.growth < 0.99) {
                ctx.fillStyle = '#14100d';
                ctx.fillRect(x + 4, y + 55, cellW - 8, 6);
                ctx.fillStyle = '#5eb878';
                ctx.fillRect(x + 5, y + 56, Math.floor((cellW - 10) * p.growth), 4);
            } else {
                drawPixelText(ctx, p.name.slice(0, 10), x + cellW / 2, y + 56, '#efe7d6', 1, 'center');
            }

            this.addHit(x, y, cellW, cellH, () => {
                this.selectedId = p.id;
                this.autoSpin = true;
                this.audio.playPotSelect();
                this.saveState();
            });
        }
    }

    renderShopTab(ctx, sel) {
        // Customer Order & Sell Box (y: 276..346)
        const baseVal = getPlantValue(sel);
        const matched = this.customer.match(sel);
        const offer = matched ? Math.round(baseVal * (1 + this.customer.bonus)) : baseVal;

        drawPS1Box(ctx, 8, 276, W - 16, 68, '#1b1612', '#e6c982');
        drawPixelText(ctx, `CUSTOMER: ${this.customer.name}`, 15, 283, '#ffd66b');
        drawPixelText(ctx, this.customer.text, 15, 295, matched ? '#78d4a2' : '#d8ceb4');

        const sellLabel = matched
            ? `SELL ${sel.name.slice(0, 12)} FOR ${offer}G (BONUS!)`
            : `SELL ${sel.name.slice(0, 13)} FOR ${offer}G`;
        drawPS1Button(ctx, 15, 310, W - 30, 26, sellLabel, {
            bg: matched ? '#2c4d32' : '#5c3c1e',
            hi: matched ? '#78d4a2' : '#e6c982',
            disabled: this.plants.length <= 2
        });
        this.addHit(15, 310, W - 30, 26, () => this.sellSelected());

        // Apothecary Serums & Special Fertilizers (y: 350..514)
        drawPixelText(ctx, 'APOTHECARY SERUMS & FERTILIZERS', 10, 352, '#e6c982');

        SERUMS.forEach((s, idx) => {
            const col = idx % 2;
            const row = Math.floor(idx / 2);
            const bx = 8 + col * 154;
            const by = 365 + row * 48;
            const bw = 150, bh = 44;
            const owned = this.inventory[s.id] || 0;
            const canBuy = this.coins >= s.price;

            drawPS1Box(ctx, bx, by, bw, bh, canBuy ? '#29221c' : '#1a1613', canBuy ? s.color : '#42382e');
            drawPixelText(ctx, s.name, bx + 6, by + 6, s.color);
            drawPixelText(ctx, `OWN:${owned}`, bx + bw - 6, by + 6, '#cfc4a4', 1, 'right');
            drawPixelText(ctx, `${s.price}G`, bx + 6, by + 18, canBuy ? '#ffd66b' : '#7a5252');
            const shortDesc = s.id === 'growth_serum' ? 'INSTANT MATURE' :
                              s.id === 'fey_pollen' ? 'GLOW & FIREFLY' :
                              s.id === 'ocular_dew' ? 'BLINKING EYES' :
                              s.id === 'astral_elixir' ? 'FLOAT & MOONS' :
                              s.id === 'prismatic_tonic' ? 'RAINBOW SHIFT' : 'MAGIC POTS';
            drawPixelText(ctx, shortDesc, bx + bw - 6, by + 18, '#b5aa95', 1, 'right');
            drawPixelText(ctx, 'TAP TO BUY', bx + bw / 2, by + 31, canBuy ? '#efe7d6' : '#5e5347', 1, 'center');

            this.addHit(bx, by, bw, bh, () => this.buySerum(s));
        });
    }

    renderDnaTab(ctx, sel) {
        const d = sel.dna;
        const weird = getWeirdnessScore(d);
        drawPixelText(ctx, `GENOME: ${sel.name} (W:${weird})`, 10, 278, '#e6c982');
        const lin = sel.parents ? `${sel.parents[0].slice(0, 12)} X ${sel.parents[1].slice(0, 12)}` : 'HEIRLOOM GEN 0 SPECIMEN';
        drawPixelText(ctx, lin, 10, 290, '#a79e8c');

        const pairs = [
            ['DEPTH', d.branchDepth],
            ['BRANCHES', d.branchCount],
            ['SYMMETRY', `${d.symmetry}X`],
            ['SPREAD', d.branchSpread.toFixed(2)],
            ['TWIST', d.branchTwist.toFixed(2)],
            ['CURVE', d.branchCurvature.toFixed(2)],
            ['HEIGHT', d.stemHeight.toFixed(2)],
            ['THICK', d.stemThickness.toFixed(2)],
            ['ASYMM', d.asymmetry.toFixed(2)],
            ['FLOAT', d.floatingGap > 0.03 ? d.floatingGap.toFixed(2) : 'NONE'],
            ['LEAF', d.leafType.slice(0, 8)],
            ['LEAF SZ', d.leafSize.toFixed(2)],
            ['LEAF HUE', `${Math.round(d.leafHue)}`],
            ['VARIEG', `${Math.round(d.variegation * 100)}%`],
            ['BLOOM', d.bloomType.replace('_', ' ').slice(0, 8)],
            ['PETALS', d.petalCount],
            ['GLOW', `${Math.round(d.bloomGlow * 100)}%`],
            ['CHROMA', `${Math.round(d.chromaticShift * 100)}%`],
            ['ORBITER', d.orbiter.replace('_', ' ').slice(0, 8)],
            ['PULSE', `${Math.round(d.breathPulse * 100)}%`],
            ['POT', d.potShape.replace('_', ' ').slice(0, 8)],
            ['POT HUE', `${Math.round(d.potHue)}`]
        ];

        pairs.forEach(([k, v], idx) => {
            const col = idx % 2;
            const row = Math.floor(idx / 2);
            const x = 8 + col * 154;
            const y = 304 + row * 19;
            drawPS1Box(ctx, x, y, 150, 17, '#1b1612', '#42382e');
            drawPixelText(ctx, k, x + 5, y + 5, '#998e7a');
            drawPixelText(ctx, String(v), x + 145, y + 5, '#efe7d6', 1, 'right');
        });
    }

    renderSeedlingModal(ctx) {
        // Darken background
        ctx.fillStyle = 'rgba(12, 9, 7, 0.82)';
        ctx.fillRect(0, 0, W, H);

        drawPS1Box(ctx, 10, 118, W - 20, 260, '#241e19', '#e6c982', '#0d0a08');
        const newGen = this.pendingSeedlings[0].gen;
        drawPixelText(ctx, `GEN ${newGen} SEEDLINGS SPROUTED!`, W / 2, 130, '#ffd66b', 1, 'center');
        drawPixelText(ctx, 'TAP ONE TO POT ON YOUR SHELF', W / 2, 144, '#cfc4a4', 1, 'center');

        this.pendingSeedlings.forEach((child, i) => {
            const cw = 92, ch = 166;
            const cx = 18 + i * 96;
            const cy = 162;
            const tier = getTier(child.gen);

            drawPS1Box(ctx, cx, cy, cw, ch, '#1b1612', tier.color);
            // Preview fully grown so player can pick their favorite!
            this.renderer.renderInViewport(
                { ...child, growth: 1.0 }, this.time * 0.9 + i, 0.24, this.time,
                cx + 4, cy + 4, cw - 8, 96, { isThumb: true }
            );
            drawPixelText(ctx, child.name.split(' ')[0].slice(0, 12), cx + cw / 2, cy + 106, tier.color, 1, 'center');
            drawPixelText(ctx, (child.name.split(' ')[1] || '').slice(0, 12), cx + cw / 2, cy + 117, '#fff7e0', 1, 'center');
            drawPixelText(ctx, child.dna.bloomType.replace('_', ' ').slice(0, 12), cx + cw / 2, cy + 132, '#bfb49d', 1, 'center');
            drawPixelText(ctx, `W:${getWeirdnessScore(child.dna)}`, cx + cw / 2, cy + 146, '#ffd66b', 1, 'center');

            this.addHit(cx, cy, cw, ch, () => this.pickSeedling(child));
        });

        drawPS1Button(ctx, 100, 342, 120, 24, 'CANCEL', { bg: '#472525', hi: '#a85252' });
        this.addHit(100, 342, 120, 24, () => {
            this.pendingSeedlings = null;
            this.audio.playClick();
        });
    }
}

window.addEventListener('DOMContentLoaded', () => {
    window.game = new PS1GreenhouseGame();
});
