// POTTERY & POLLEN — Cozy PS1 Greenhouse App Controller
import { createStarterPlants, crossPlants, getTier, getWeirdnessScore } from './genetics.js';
import { PS1Renderer } from './ps1renderer.js';
import { CozyAudio } from './cozyaudio.js';

const SAVE_KEY = 'pottery_pollen_ps1_v1';
const MAX_SHELF = 12;

class GreenhouseApp {
    constructor() {
        this.canvas = document.getElementById('ps1-canvas');
        this.renderer = new PS1Renderer(this.canvas, true);
        this.audio = new CozyAudio();

        this.plants = [];
        this.selectedId = null;
        this.parentAId = null;
        this.parentBId = null;
        this.pendingSeedlings = [];
        this.seedlingRenderers = [];

        this.rotY = 0.4;
        this.tiltX = 0.24;
        this.autoSpin = true;
        this.time = 0;
        this.lastFrame = performance.now();
        this.toastTimer = 0;

        this.loadState();
        this.bindEvents();
        this.renderShelf();
        this.updateUI();

        requestAnimationFrame((t) => this.loop(t));
    }

    loadState() {
        try {
            const raw = localStorage.getItem(SAVE_KEY);
            if (raw) {
                const data = JSON.parse(raw);
                if (Array.isArray(data.plants) && data.plants.length > 0) {
                    this.plants = data.plants;
                    this.selectedId = data.selectedId || this.plants[0].id;
                    this.parentAId = data.parentAId || this.plants[0].id;
                    this.parentBId = data.parentBId || (this.plants[1] ? this.plants[1].id : this.plants[0].id);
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
                parentBId: this.parentBId
            }));
        } catch (_) {}
    }

    getPlant(id) {
        return this.plants.find(p => p.id === id) || this.plants[0];
    }

    getSelected() {
        return this.getPlant(this.selectedId);
    }

    bindEvents() {
        const unlock = () => this.audio.unlock();
        window.addEventListener('pointerdown', unlock, { passive: true });

        // Drag to spin & tilt 3D pot
        const stage = document.getElementById('stage-wrap');
        let dragging = false, lastX = 0, lastY = 0;
        stage.addEventListener('pointerdown', (e) => {
            dragging = true;
            this.autoSpin = false;
            lastX = e.clientX;
            lastY = e.clientY;
            stage.setPointerCapture(e.pointerId);
            document.getElementById('drag-hint').classList.add('hidden');
        });
        stage.addEventListener('pointermove', (e) => {
            if (!dragging) return;
            const dx = e.clientX - lastX;
            const dy = e.clientY - lastY;
            lastX = e.clientX;
            lastY = e.clientY;
            this.rotY += dx * 0.015;
            this.tiltX = Math.max(-0.25, Math.min(0.85, this.tiltX + dy * 0.01));
        });
        const stopDrag = () => { dragging = false; };
        stage.addEventListener('pointerup', stopDrag);
        stage.addEventListener('pointercancel', stopDrag);

        // Top toggles
        document.getElementById('btn-mute').addEventListener('click', () => {
            const m = this.audio.toggleMute();
            document.getElementById('btn-mute').textContent = m ? '🔇' : '🔊';
        });
        document.getElementById('btn-crt').addEventListener('click', (e) => {
            this.renderer.enableDither = !this.renderer.enableDither;
            document.getElementById('scanlines').classList.toggle('off', !this.renderer.enableDither);
            e.target.classList.toggle('active', this.renderer.enableDither);
            this.audio.playClick();
        });

        // Action strip
        document.getElementById('btn-water').addEventListener('click', () => {
            const p = this.getSelected();
            p.watered = true;
            p.growth = Math.min(1.0, (p.growth || 1) + 0.35);
            this.audio.playWater();
            this.showToast(`💧 Watered ${p.name}! It looks happy.`);
            this.saveState();
        });

        document.getElementById('btn-set-a').addEventListener('click', () => {
            this.parentAId = this.getSelected().id;
            this.audio.playClick();
            this.showToast(`Assigned ${this.getSelected().name} as Parent A`);
            this.updateUI();
            this.renderShelf();
            this.saveState();
        });

        document.getElementById('btn-set-b').addEventListener('click', () => {
            this.parentBId = this.getSelected().id;
            this.audio.playClick();
            this.showToast(`Assigned ${this.getSelected().name} as Parent B`);
            this.updateUI();
            this.renderShelf();
            this.saveState();
        });

        document.getElementById('btn-dna').addEventListener('click', () => {
            this.audio.playClick();
            this.openDnaModal(this.getSelected());
        });

        document.getElementById('btn-compost').addEventListener('click', () => {
            if (this.plants.length <= 2) {
                this.showToast('Keep at least 2 plants so you can cross-pollinate!');
                return;
            }
            const sel = this.getSelected();
            this.plants = this.plants.filter(p => p.id !== sel.id);
            this.selectedId = this.plants[0].id;
            if (this.parentAId === sel.id) this.parentAId = this.plants[0].id;
            if (this.parentBId === sel.id) this.parentBId = this.plants[1] ? this.plants[1].id : this.plants[0].id;
            this.audio.playClick();
            this.showToast(`Composted ${sel.name}. Shelf space freed!`);
            this.renderShelf();
            this.updateUI();
            this.saveState();
        });

        // Cross-pollinate!
        document.getElementById('btn-cross').addEventListener('click', () => this.doCrossPollinate());
        document.getElementById('close-seedlings').addEventListener('click', () => {
            document.getElementById('modal-seedlings').classList.add('hidden');
            this.pendingSeedlings = [];
            this.seedlingRenderers = [];
        });
        document.getElementById('close-dna').addEventListener('click', () => {
            document.getElementById('modal-dna').classList.add('hidden');
        });
    }

    doCrossPollinate() {
        if (this.plants.length >= MAX_SHELF) {
            this.showToast('Shelf full (12/12)! Compost a plant first.');
            return;
        }
        const pA = this.getPlant(this.parentAId);
        const pB = this.getPlant(this.parentBId);
        const chaos = document.getElementById('chk-chaos').checked ? 1 : 0;

        this.pendingSeedlings = [
            crossPlants(pA, pB, chaos),
            crossPlants(pA, pB, chaos),
            crossPlants(pA, pB, chaos + 0.35) // 3rd seedling is always a tiny bit wilder!
        ];
        // Show seedlings fully grown in preview so player can admire them, then sprout when potted!
        const newGen = this.pendingSeedlings[0].gen;
        this.audio.playCross(newGen);

        document.getElementById('seedling-title').textContent = `✨ Gen ${newGen} Seedlings (${getTier(newGen).name})`;
        const grid = document.getElementById('seedling-choices');
        grid.innerHTML = '';
        this.seedlingRenderers = [];

        this.pendingSeedlings.forEach((child) => {
            const card = document.createElement('div');
            card.className = 'seedling-card';
            const cv = document.createElement('canvas');
            cv.width = 96;
            cv.height = 96;
            const tier = getTier(child.gen);
            const meta = `${child.dna.bloomType} • ${child.dna.potShape.replace('_', ' ')}`;
            card.appendChild(cv);
            card.insertAdjacentHTML('beforeend', `
                <div class="seedling-card-name" style="color:${tier.color}">${child.name}</div>
                <div class="seedling-card-meta">${meta}</div>
            `);
            card.addEventListener('click', () => {
                child.growth = 0.14; // Sprouts up cozily on the main stage!
                this.plants.unshift(child);
                this.selectedId = child.id;
                this.parentAId = child.id; // Ready to keep escalating!
                this.autoSpin = true;
                document.getElementById('modal-seedlings').classList.add('hidden');
                this.pendingSeedlings = [];
                this.seedlingRenderers = [];
                this.audio.playWater();
                this.showToast(`Potted ${child.name} (Gen ${child.gen})!`);
                this.renderShelf();
                this.updateUI();
                this.saveState();
            });
            grid.appendChild(card);

            const r = new PS1Renderer(cv, false);
            this.seedlingRenderers.push({ renderer: r, plant: { ...child, growth: 1.0 } });
        });

        document.getElementById('modal-seedlings').classList.remove('hidden');
    }

    openDnaModal(plant) {
        const d = plant.dna;
        const tier = getTier(plant.gen);
        const weird = getWeirdnessScore(d);
        document.getElementById('dna-title').textContent = `🧬 ${plant.name} (Gen ${plant.gen})`;

        const body = document.getElementById('dna-body');
        const lineage = plant.parents ? `Crossed from: <b>${plant.parents[0]}</b> × <b>${plant.parents[1]}</b>` : 'Original Gen 0 Heirloom Plant';
        const rows = [
            ['Weirdness', `${weird} (${tier.name})`],
            ['Branch Depth', d.branchDepth],
            ['Branches', d.branchCount],
            ['Symmetry', `${d.symmetry}-fold`],
            ['Spread', d.branchSpread.toFixed(2)],
            ['Twist', d.branchTwist.toFixed(2)],
            ['Curvature', d.branchCurvature.toFixed(2)],
            ['Stem Height', d.stemHeight.toFixed(2)],
            ['Thickness', d.stemThickness.toFixed(2)],
            ['Asymmetry', d.asymmetry.toFixed(2)],
            ['Anti-Gravity', d.floatingGap > 0.03 ? d.floatingGap.toFixed(2) : 'None'],
            ['Leaf Shape', d.leafType],
            ['Leaf Size', d.leafSize.toFixed(2)],
            ['Leaf Hue', `${Math.round(d.leafHue)}°`],
            ['Variegation', `${Math.round(d.variegation * 100)}%`],
            ['Bloom Type', d.bloomType.replace('_', ' ')],
            ['Petals', d.petalCount],
            ['Bloom Size', d.bloomSize.toFixed(2)],
            ['Biolum Glow', `${Math.round(d.bloomGlow * 100)}%`],
            ['Chroma Shift', `${Math.round(d.chromaticShift * 100)}%`],
            ['Orbiters', d.orbiter.replace('_', ' ')],
            ['Breath Pulse', `${Math.round(d.breathPulse * 100)}%`],
            ['Pot Shape', d.potShape.replace('_', ' ')],
            ['Pot Hue', `${Math.round(d.potHue)}°`]
        ];

        body.innerHTML = `<div class="dna-banner" style="border-left-color:${tier.color}">${lineage}<br><i>${tier.desc}</i></div>` +
            rows.map(([k, v]) => `<div class="dna-chip"><span>${k}</span><span>${v}</span></div>`).join('');
        document.getElementById('modal-dna').classList.remove('hidden');
    }

    renderShelf() {
        const grid = document.getElementById('shelf-grid');
        grid.innerHTML = '';
        document.getElementById('shelf-count').textContent = this.plants.length;

        this.plants.forEach((p) => {
            const tile = document.createElement('div');
            tile.className = 'pot-tile' + (p.id === this.selectedId ? ' selected' : '');
            const cv = document.createElement('canvas');
            cv.width = 64;
            cv.height = 64;
            const r = new PS1Renderer(cv, false);
            r.render({ ...p, growth: 1.0 }, 0.45, 0.22, 0, { isThumb: true });

            tile.appendChild(cv);
            tile.insertAdjacentHTML('beforeend', `
                <span class="pot-tile-gen">G${p.gen}</span>
                ${p.id === this.parentAId ? '<span class="pot-tile-mark a">A</span>' : ''}
                ${p.id === this.parentBId ? '<span class="pot-tile-mark b">B</span>' : ''}
                <div class="pot-tile-name">${p.name}</div>
            `);
            tile.addEventListener('click', () => {
                this.selectedId = p.id;
                this.autoSpin = true;
                this.audio.playPotSelect();
                this.renderShelf();
                this.updateUI();
                this.saveState();
            });
            grid.appendChild(tile);
        });
    }

    updateUI() {
        const sel = this.getSelected();
        const tier = getTier(sel.gen);
        const maxGen = Math.max(...this.plants.map(p => p.gen));

        document.getElementById('stat-summary').textContent = `Max Gen ${maxGen} • ${this.plants.length}/${MAX_SHELF} Potted`;
        document.getElementById('plant-name').textContent = sel.name;
        document.getElementById('plant-latin').textContent = sel.latin;
        document.getElementById('plant-gen-badge').textContent = `GEN ${sel.gen}`;
        const tb = document.getElementById('plant-tier-badge');
        tb.textContent = tier.name;
        tb.style.borderColor = tier.color;
        tb.style.color = tier.color;

        const pA = this.getPlant(this.parentAId);
        const pB = this.getPlant(this.parentBId);
        document.getElementById('slot-a-name').textContent = pA ? `${pA.name} (G${pA.gen})` : 'Pick Parent A';
        document.getElementById('slot-b-name').textContent = pB ? `${pB.name} (G${pB.gen})` : 'Pick Parent B';
        document.getElementById('btn-cross').disabled = !(pA && pB);
    }

    showToast(msg) {
        const el = document.getElementById('toast');
        el.textContent = msg;
        el.classList.remove('hidden');
        this.toastTimer = 2.8;
    }

    loop(now) {
        const dt = Math.min(0.05, (now - this.lastFrame) / 1000);
        this.lastFrame = now;
        this.time += dt;

        if (this.toastTimer > 0) {
            this.toastTimer -= dt;
            if (this.toastTimer <= 0) document.getElementById('toast').classList.add('hidden');
        }

        const sel = this.getSelected();
        if (sel) {
            // Smooth cozy sprout animation for newly potted plants
            if (sel.growth < 1.0) {
                sel.growth = Math.min(1.0, sel.growth + dt * 0.55);
            }
            if (this.autoSpin) this.rotY += dt * 0.35;
            this.renderer.render(sel, this.rotY, this.tiltX, this.time);
        }

        // Spin live 3D previews inside Seedling Picker modal
        if (this.seedlingRenderers.length > 0) {
            for (const sr of this.seedlingRenderers) {
                sr.renderer.render(sr.plant, this.time * 0.85, 0.24, this.time, { isThumb: true });
            }
        }

        requestAnimationFrame((t) => this.loop(t));
    }
}

window.addEventListener('DOMContentLoaded', () => {
    window.greenhouse = new GreenhouseApp();
});
