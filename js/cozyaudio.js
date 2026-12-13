// POTTERY & POLLEN — Cozy PS1 Ambient Lo-Fi Synth & Tactile Greenhouse SFX
export class CozyAudio {
    constructor() {
        this.ctx = null;
        this.muted = false;
        this.bgmTimer = null;
        this.step = 0;
    }

    unlock() {
        if (!this.ctx) {
            const AC = window.AudioContext || window.webkitAudioContext;
            if (AC) this.ctx = new AC();
        }
        if (this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume().catch(() => {});
        }
        if (this.ctx && !this.bgmTimer) this.startAmbient();
    }

    toggleMute() {
        this.muted = !this.muted;
        return this.muted;
    }

    playTone(freq, dur = 0.25, type = 'sine', vol = 0.14, delay = 0) {
        if (!this.ctx || this.muted) return;
        const now = this.ctx.currentTime + delay;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(vol, now + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + dur + 0.02);
    }

    playClick() {
        this.playTone(520, 0.07, 'triangle', 0.10);
    }

    playWater() {
        // Gentle water drop arpeggio
        [440, 587, 740, 880].forEach((f, i) => this.playTone(f, 0.18, 'sine', 0.10, i * 0.055));
    }

    playCross(gen = 1) {
        // Warm magical pollen swirl chime; gets weirder/dreamier at higher gens!
        const notes = gen >= 6
            ? [392, 493.88, 622.25, 783.99, 987.77]
            : [329.63, 440, 554.37, 659.25, 880];
        notes.forEach((f, i) => this.playTone(f, 0.45, 'triangle', 0.11, i * 0.075));
    }

    playPotSelect() {
        this.playTone(392, 0.12, 'triangle', 0.09);
        this.playTone(493.88, 0.14, 'sine', 0.07, 0.04);
    }

    playCoin() {
        this.playTone(987.77, 0.09, 'square', 0.07);
        this.playTone(1318.51, 0.22, 'square', 0.07, 0.06);
    }

    playSerum() {
        [523, 659, 880, 1174].forEach((f, i) => this.playTone(f, 0.22, 'triangle', 0.09, i * 0.05));
    }

    startAmbient() {
        // Soft, slow PS1-style cozy Rhodes/kalimba chord progressions (Fmaj7 -> Em7 -> Dm7 -> Cmaj7)
        const chords = [
            [174.61, 220.00, 261.63, 329.63],
            [164.81, 196.00, 246.94, 293.66],
            [146.83, 174.61, 220.00, 261.63],
            [130.81, 164.81, 196.00, 246.94]
        ];
        this.bgmTimer = setInterval(() => {
            if (!this.ctx || this.muted || this.ctx.state !== 'running') return;
            const ch = chords[Math.floor(this.step / 4) % chords.length];
            const note = ch[this.step % ch.length];
            this.playTone(note * 2, 1.35, 'sine', 0.028);
            if (this.step % 4 === 0) {
                this.playTone(ch[0], 2.2, 'triangle', 0.025);
            }
            this.step++;
        }, 720);
    }
}
