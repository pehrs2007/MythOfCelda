// MythOfCelda - Audio & Chiptune SFX / BGM Engine
export class AudioManager {
    constructor() {
        this.ctx = null;
        this.muted = false;
        this.bgmEnabled = true;
        this.bgmTimer = null;
        this.bgmMode = 'overworld';
        this.bgmStep = 0;
        this.buffers = {};
        this.sfxFiles = {
            sword: 'assets/audio/sword_swing.wav',
            hit: 'assets/audio/hit_enemy.wav',
            hurt: 'assets/audio/player_hurt.wav',
            gem: 'assets/audio/pickup_gem.wav',
            heart: 'assets/audio/pickup_heart.wav',
            chest: 'assets/audio/chest_open.wav',
            unlock: 'assets/audio/door_unlock.wav'
        };
        this.loaded = false;
    }

    unlock() {
        if (!this.ctx) {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (AC) this.ctx = new AC();
        }
        if (this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume().catch(() => {});
        }
        if (!this.loaded && this.ctx) {
            this.loaded = true;
            this.preloadSfx();
            if (this.bgmEnabled) this.startBgm();
        }
    }

    async preloadSfx() {
        for (const [key, url] of Object.entries(this.sfxFiles)) {
            try {
                const res = await fetch(url);
                if (!res.ok) continue;
                const arr = await res.arrayBuffer();
                this.buffers[key] = await this.ctx.decodeAudioData(arr);
            } catch (_) {
                // Fallback to synth if opened via file:// without CORS
            }
        }
    }

    play(name, volume = 0.55) {
        if (this.muted || !this.ctx) return;
        if (this.buffers[name]) {
            const src = this.ctx.createBufferSource();
            const gain = this.ctx.createGain();
            src.buffer = this.buffers[name];
            gain.gain.value = volume;
            src.connect(gain);
            gain.connect(this.ctx.destination);
            src.start(0);
            return;
        }
        // Clean Web Audio fallback synth
        this.playSynth(name, volume * 0.5);
    }

    playSynth(name, vol = 0.25) {
        if (!this.ctx || this.muted) return;
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.connect(gain);
        gain.connect(this.ctx.destination);

        if (name === 'sword') {
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(520, now);
            osc.frequency.exponentialRampToValueAtTime(160, now + 0.11);
            gain.gain.setValueAtTime(vol, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
            osc.start(now); osc.stop(now + 0.12);
        } else if (name === 'hit') {
            osc.type = 'square';
            osc.frequency.setValueAtTime(220, now);
            osc.frequency.exponentialRampToValueAtTime(75, now + 0.12);
            gain.gain.setValueAtTime(vol, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
            osc.start(now); osc.stop(now + 0.13);
        } else if (name === 'hurt') {
            osc.type = 'square';
            osc.frequency.setValueAtTime(300, now);
            osc.frequency.linearRampToValueAtTime(110, now + 0.22);
            gain.gain.setValueAtTime(vol, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
            osc.start(now); osc.stop(now + 0.24);
        } else if (name === 'gem') {
            osc.type = 'square';
            osc.frequency.setValueAtTime(988, now);
            osc.frequency.setValueAtTime(1319, now + 0.06);
            gain.gain.setValueAtTime(vol * 0.7, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
            osc.start(now); osc.stop(now + 0.18);
        } else if (name === 'levelup' || name === 'chest') {
            const notes = name === 'levelup' ? [523, 659, 784, 1046] : [587, 740, 880, 1175];
            osc.type = 'square';
            notes.forEach((f, idx) => osc.frequency.setValueAtTime(f, now + idx * 0.08));
            gain.gain.setValueAtTime(vol * 0.8, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
            osc.start(now); osc.stop(now + 0.45);
        } else if (name === 'magic') {
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(660, now);
            osc.frequency.exponentialRampToValueAtTime(1180, now + 0.15);
            gain.gain.setValueAtTime(vol, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
            osc.start(now); osc.stop(now + 0.16);
        } else {
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(523, now);
            osc.frequency.setValueAtTime(659, now + 0.07);
            gain.gain.setValueAtTime(vol * 0.7, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
            osc.start(now); osc.stop(now + 0.18);
        }
    }

    setBgmMode(mode) {
        if (this.bgmMode !== mode) {
            this.bgmMode = mode;
            this.bgmStep = 0;
        }
    }

    toggleMute() {
        this.muted = !this.muted;
        return this.muted;
    }

    startBgm() {
        if (this.bgmTimer) return;
        // Original medieval fantasy chiptune melodies
        const melodies = {
            overworld: [
                293.66, 0, 440.00, 392.00, 329.63, 392.00, 440.00, 0,
                587.33, 0, 523.25, 440.00, 392.00, 329.63, 293.66, 0
            ],
            village: [
                392.00, 493.88, 587.33, 493.88, 523.25, 440.00, 392.00, 0,
                329.63, 392.00, 440.00, 493.88, 440.00, 392.00, 392.00, 0
            ],
            dungeon: [
                220.00, 0, 261.63, 246.94, 220.00, 0, 196.00, 207.65,
                220.00, 0, 329.63, 311.13, 293.66, 261.63, 246.94, 0
            ]
        };

        this.bgmTimer = setInterval(() => {
            if (this.muted || !this.bgmEnabled || !this.ctx || this.ctx.state !== 'running') return;
            const seq = melodies[this.bgmMode] || melodies.overworld;
            const freq = seq[this.bgmStep % seq.length];
            this.bgmStep++;
            if (!freq) return;

            const now = this.ctx.currentTime;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = this.bgmMode === 'dungeon' ? 'triangle' : 'square';
            osc.frequency.setValueAtTime(freq, now);
            gain.gain.setValueAtTime(0.032, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
            osc.connect(gain);
            gain.connect(this.ctx.destination);
            osc.start(now);
            osc.stop(now + 0.25);
        }, 270);
    }
}
