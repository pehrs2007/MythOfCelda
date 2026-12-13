// POTTERY & POLLEN — Authentic PS1 Low-Poly 3D Software Rasterizer & Procedural Plant Mesh Builder
import { mulberry32 } from './genetics.js';

// 4x4 Bayer Matrix for authentic PS1 ordered dithering
const BAYER4 = [
    [ 0,  8,  2, 10],
    [12,  4, 14,  6],
    [ 3, 11,  1,  9],
    [15,  7, 13,  5]
];

export function hslToRgb(h, s, l) {
    h = ((h % 360) + 360) % 360;
    s = Math.max(0, Math.min(100, s)) / 100;
    l = Math.max(0, Math.min(100, l)) / 100;
    const c = (1 - Math.abs(2 * l - 1)) * s;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = l - c / 2;
    let r = 0, g = 0, b = 0;
    if (h < 60) { r = c; g = x; }
    else if (h < 120) { r = x; g = c; }
    else if (h < 180) { g = c; b = x; }
    else if (h < 240) { g = x; b = c; }
    else if (h < 300) { r = x; b = c; }
    else { r = c; b = x; }
    return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
}

function vAdd(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
function vSub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
function vScale(a, s) { return [a[0] * s, a[1] * s, a[2] * s]; }
function vCross(a, b) {
    return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
function vDot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
function vNorm(a) {
    const l = Math.hypot(a[0], a[1], a[2]) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
}

function rotY(v, a) {
    const c = Math.cos(a), s = Math.sin(a);
    return [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c];
}
function rotX(v, a) {
    const c = Math.cos(a), s = Math.sin(a);
    return [v[0], v[1] * c - v[2] * s, v[1] * s + v[2] * c];
}
function rotZ(v, a) {
    const c = Math.cos(a), s = Math.sin(a);
    return [v[0] * c - v[1] * s, v[0] * s + v[1] * c, v[2]];
}

// =============================================================================
// PROCEDURAL 3D PLANT + POT MESH GENERATOR
// =============================================================================
export function buildPlantGeometry(plant, time = 0) {
    const dna = plant.dna;
    const rng = mulberry32(plant.seed);
    const tris = []; // { v0, v1, v2, col:[r,g,b], emissive:0..1 }
    const growth = Math.max(0.08, Math.min(1.0, plant.growth ?? 1.0));
    const chroma = dna.chromaticShift > 0 ? (time * 45 * dna.chromaticShift) : 0;

    const addTri = (v0, v1, v2, col, emissive = 0) => {
        tris.push({ v0, v1, v2, col, emissive });
    };
    const addQuad = (a, b, c, d, col, emissive = 0) => {
        addTri(a, b, c, col, emissive);
        addTri(a, c, d, col, emissive);
    };

    // -------------------------------------------------------------------------
    // 1. PROCEDURAL LOW-POLY POT (Revolved lathe)
    // -------------------------------------------------------------------------
    const potBob = dna.potShape === 'floating_stone' ? Math.sin(time * 2.2) * 0.12 : 0;
    const potSides = dna.potShape === 'hex_crystal' ? 6 : (dna.potShape === 'floating_stone' ? 5 : 8);
    const potSat = dna.gen < 2 ? 48 : (dna.gen < 5 ? 60 : 72);
    const potLight = dna.potShape === 'floating_stone' ? 34 : (dna.potShape === 'hex_crystal' ? 52 : 44);
    const potCol = hslToRgb(dna.potHue + chroma * 0.25, potSat, potLight);
    const rimCol = hslToRgb(dna.potRimHue + chroma * 0.4, potSat + 10, potLight + 10);
    const hyd = plant.hydration ?? 65;
    const soilCol = hyd < 18 ? [125, 102, 76] :
                    (hyd > (dna.overwaterLimit || 92) ? [32, 42, 54] :
                    (dna.gen >= 8 ? hslToRgb((dna.potHue + 180) % 360, 45, 22) : [62, 43, 30]));
    const potEmissive = dna.potShape === 'hex_crystal' ? 0.35 : (dna.potShape === 'floating_stone' ? 0.2 : 0);

    // Profile: [y, radius]
    const profiles = {
        terracotta:     [[-1.0, 0.56], [-0.22, 0.78], [-0.18, 0.86], [0.0, 0.86], [0.0, 0.74]],
        bowl:           [[-0.85, 0.48], [-0.45, 0.88], [-0.1, 0.84], [0.0, 0.76]],
        tall_vase:      [[-1.15, 0.48], [-0.65, 0.76], [-0.25, 0.56], [0.0, 0.74], [0.0, 0.64]],
        chalice:        [[-1.1, 0.55], [-0.88, 0.24], [-0.55, 0.28], [-0.15, 0.84], [0.0, 0.88]],
        hex_crystal:    [[-1.05, 0.30], [-0.55, 0.88], [-0.12, 0.80], [0.0, 0.72]],
        floating_stone: [[-0.95, 0.15], [-0.55, 0.82], [-0.15, 0.88], [0.0, 0.76]]
    };
    const prof = profiles[dna.potShape] || profiles.terracotta;

    for (let r = 0; r < prof.length - 1; r++) {
        const [y0, rad0] = prof[r];
        const [y1, rad1] = prof[r + 1];
        const isRim = r >= prof.length - 2;
        for (let i = 0; i < potSides; i++) {
            const a0 = (i / potSides) * Math.PI * 2;
            const a1 = ((i + 1) / potSides) * Math.PI * 2;
            const p00 = [Math.cos(a0) * rad0, y0 + potBob, Math.sin(a0) * rad0];
            const p10 = [Math.cos(a1) * rad0, y0 + potBob, Math.sin(a1) * rad0];
            const p11 = [Math.cos(a1) * rad1, y1 + potBob, Math.sin(a1) * rad1];
            const p01 = [Math.cos(a0) * rad1, y1 + potBob, Math.sin(a0) * rad1];
            addQuad(p00, p10, p11, p01, isRim ? rimCol : potCol, potEmissive);
        }
    }
    // Soil cap at top of pot
    const topRad = prof[prof.length - 1][1];
    const soilCenter = [0, -0.02 + potBob, 0];
    for (let i = 0; i < potSides; i++) {
        const a0 = (i / potSides) * Math.PI * 2;
        const a1 = ((i + 1) / potSides) * Math.PI * 2;
        addTri(
            soilCenter,
            [Math.cos(a1) * topRad, -0.02 + potBob, Math.sin(a1) * topRad],
            [Math.cos(a0) * topRad, -0.02 + potBob, Math.sin(a0) * topRad],
            soilCol, 0
        );
    }

    // -------------------------------------------------------------------------
    // 2. HELPERS FOR LEAVES & BLOOMS
    // -------------------------------------------------------------------------
    const isDead = !!plant.dead;
    const leafColMain = isDead ? [112, 92, 68] : hslToRgb(dna.leafHue + chroma, dna.leafSat, dna.leafLight);
    const leafColTip  = isDead ? [92, 74, 54] : hslToRgb(
        dna.leafHue + chroma + dna.variegation * 75,
        Math.min(98, dna.leafSat + dna.variegation * 22),
        Math.min(82, dna.leafLight + dna.variegation * 24)
    );
    const stemCol = isDead ? [84, 68, 52] : hslToRgb(
        dna.gen < 3 ? (dna.leafHue - 18) : (dna.leafHue + 20 + chroma * 0.5),
        Math.max(25, dna.leafSat - 14),
        Math.max(24, dna.leafLight - 10)
    );
    const bloomCol = isDead ? [96, 80, 62] : hslToRgb(dna.bloomHue + chroma * 1.3, dna.gen < 2 ? 68 : 88, dna.gen < 2 ? 66 : 62);
    const bloomCoreCol = isDead ? [78, 66, 52] : hslToRgb((dna.bloomHue + 45 + chroma) % 360, 92, 76);

    const pulse = isDead ? 1.0 : (1.0 + Math.sin(time * 2.8) * dna.breathPulse);
    const swayX = isDead ? 0 : Math.sin(time * dna.swaySpeed) * dna.swayAmp;
    const swayZ = isDead ? 0 : Math.cos(time * dna.swaySpeed * 0.8) * dna.swayAmp * 0.7;

    const addLeaf = (origin, yaw, pitch, scale) => {
        const s = scale * dna.leafSize * growth * pulse;
        if (s < 0.04) return;
        const xf = (v) => vAdd(origin, rotY(rotX(v, pitch), yaw));
        const lt = dna.leafType;
        const em = dna.bloomGlow * 0.35;

        if (lt === 'round' || lt === 'succulent') {
            const w = lt === 'succulent' ? s * 0.58 : s * 0.45;
            const h = lt === 'succulent' ? s * 0.18 : 0.03;
            const p0 = xf([0, 0, 0]);
            const p1 = xf([-w, h, s * 0.45]);
            const p2 = xf([0, h * 0.5, s]);
            const p3 = xf([w, h, s * 0.45]);
            addTri(p0, p1, p2, leafColMain, em);
            addTri(p0, p2, p3, leafColTip, em);
        } else if (lt === 'pointed' || lt === 'needle' || lt === 'ribbon') {
            const w = lt === 'needle' ? s * 0.14 : (lt === 'ribbon' ? s * 0.22 : s * 0.34);
            const len = lt === 'ribbon' ? s * 1.45 : s * 1.15;
            const drop = lt === 'ribbon' ? -s * 0.35 : s * 0.08;
            const p0 = xf([0, 0, 0]);
            const p1 = xf([-w, 0.04, len * 0.4]);
            const p2 = xf([0, drop, len]);
            const p3 = xf([w, 0.04, len * 0.4]);
            addQuad(p0, p1, p2, p3, leafColMain, em);
        } else if (lt === 'fern') {
            for (let f = 0; f < 3; f++) {
                const z0 = f * s * 0.38;
                const w = s * (0.45 - f * 0.1);
                addTri(xf([0, 0, z0]), xf([-w, 0.02, z0 + s * 0.22]), xf([0, -0.04, z0 + s * 0.42]), leafColMain, em);
                addTri(xf([0, 0, z0]), xf([0, -0.04, z0 + s * 0.42]), xf([w, 0.02, z0 + s * 0.22]), leafColTip, em);
            }
        } else if (lt === 'heart') {
            const w = s * 0.52;
            addTri(xf([0, 0, 0]), xf([-w, 0.05, s * 0.3]), xf([-w * 0.45, 0.04, s * 0.85]), leafColMain, em);
            addTri(xf([0, 0, 0]), xf([w * 0.45, 0.04, s * 0.85]), xf([w, 0.05, s * 0.3]), leafColTip, em);
            addTri(xf([0, 0, 0]), xf([-w * 0.45, 0.04, s * 0.85]), xf([w * 0.45, 0.04, s * 0.85]), leafColMain, em);
        } else if (lt === 'crystal') {
            const w = s * 0.28;
            const tip = xf([0, 0.06, s * 1.25]);
            const b1 = xf([-w, 0, s * 0.3]);
            const b2 = xf([w, 0, s * 0.3]);
            const b3 = xf([0, w, s * 0.3]);
            addTri(xf([0, 0, 0]), b1, tip, leafColMain, 0.45);
            addTri(xf([0, 0, 0]), tip, b2, leafColTip, 0.55);
            addTri(b1, b3, tip, leafColTip, 0.65);
        }
    };

    const addBloom = (center, scale = 1.0) => {
        if (dna.bloomType === 'none') return;
        const s = dna.bloomSize * scale * growth * pulse;
        if (s < 0.05) return;
        const em = Math.max(dna.bloomGlow, dna.bloomType === 'lantern' || dna.bloomType === 'halo_orb' ? 0.75 : 0.15);
        const pc = Math.max(3, Math.min(10, dna.petalCount));

        if (dna.bloomType === 'bud') {
            for (let i = 0; i < 4; i++) {
                const a0 = (i / 4) * Math.PI * 2;
                const a1 = ((i + 1) / 4) * Math.PI * 2;
                const b0 = vAdd(center, [Math.cos(a0) * s * 0.4, 0, Math.sin(a0) * s * 0.4]);
                const b1 = vAdd(center, [Math.cos(a1) * s * 0.4, 0, Math.sin(a1) * s * 0.4]);
                const top = vAdd(center, [0, s * 0.75, 0]);
                addTri(b0, b1, top, bloomCol, em);
            }
        } else if (dna.bloomType === 'daisy' || dna.bloomType === 'lotus' || dna.bloomType === 'tulip') {
            const lift = dna.bloomType === 'tulip' ? s * 0.85 : (dna.bloomType === 'lotus' ? s * 0.45 : s * 0.15);
            for (let i = 0; i < pc; i++) {
                const a = (i / pc) * Math.PI * 2 + time * 0.15 * dna.chromaticShift;
                const aL = a - 0.28, aR = a + 0.28;
                const p0 = center;
                const p1 = vAdd(center, [Math.cos(aL) * s * 0.55, lift * 0.4, Math.sin(aL) * s * 0.55]);
                const p2 = vAdd(center, [Math.cos(a) * s * 1.05, lift, Math.sin(a) * s * 1.05]);
                const p3 = vAdd(center, [Math.cos(aR) * s * 0.55, lift * 0.4, Math.sin(aR) * s * 0.55]);
                addQuad(p0, p1, p2, p3, i % 2 === 0 ? bloomCol : bloomCoreCol, em);
            }
        } else if (dna.bloomType === 'mushroom') {
            const segs = 6;
            const capTop = vAdd(center, [0, s * 0.85, 0]);
            for (let i = 0; i < segs; i++) {
                const a0 = (i / segs) * Math.PI * 2;
                const a1 = ((i + 1) / segs) * Math.PI * 2;
                const r = s * 1.05;
                const p0 = vAdd(center, [Math.cos(a0) * r, s * 0.1, Math.sin(a0) * r]);
                const p1 = vAdd(center, [Math.cos(a1) * r, s * 0.1, Math.sin(a1) * r]);
                addTri(p0, p1, capTop, i % 2 === 0 ? bloomCol : bloomCoreCol, em);
                addTri(center, p1, p0, [235, 226, 200], 0.1);
            }
        } else if (dna.bloomType === 'lantern' || dna.bloomType === 'halo_orb') {
            const segs = 5;
            const top = vAdd(center, [0, s * 0.9, 0]);
            const bot = vAdd(center, [0, -s * 0.5, 0]);
            for (let i = 0; i < segs; i++) {
                const a0 = (i / segs) * Math.PI * 2 + time * 0.6;
                const a1 = ((i + 1) / segs) * Math.PI * 2 + time * 0.6;
                const p0 = vAdd(center, [Math.cos(a0) * s * 0.65, s * 0.2, Math.sin(a0) * s * 0.65]);
                const p1 = vAdd(center, [Math.cos(a1) * s * 0.65, s * 0.2, Math.sin(a1) * s * 0.65]);
                addTri(p0, p1, top, bloomCoreCol, 0.85);
                addTri(p1, p0, bot, bloomCol, 0.75);
            }
            if (dna.bloomType === 'halo_orb') {
                // Floating golden/glowing halo ring around orb!
                const r = s * 1.25;
                for (let i = 0; i < 8; i++) {
                    const a0 = (i / 8) * Math.PI * 2 + time * 1.4;
                    const a1 = ((i + 1) / 8) * Math.PI * 2 + time * 1.4;
                    const q0 = vAdd(center, [Math.cos(a0) * r, s * 0.2, Math.sin(a0) * r]);
                    const q1 = vAdd(center, [Math.cos(a1) * r, s * 0.2, Math.sin(a1) * r]);
                    const q2 = vAdd(center, [Math.cos(a1) * (r * 0.82), s * 0.26, Math.sin(a1) * (r * 0.82)]);
                    addTri(q0, q1, q2, [255, 235, 130], 0.95);
                }
            }
        } else if (dna.bloomType === 'eye') {
            // Iconic weird cozy blinking botanical eyeball!
            const blink = (Math.sin(time * 2.1 + center[0] * 3) > 0.94) ? 0.15 : 1.0;
            const r = s * 0.78;
            const white = [245, 240, 230];
            const iris = bloomCol;
            const pupil = [22, 16, 28];
            // Outer petals framing the eye
            for (let i = 0; i < 6; i++) {
                const a = (i / 6) * Math.PI * 2;
                addTri(
                    vAdd(center, [Math.cos(a - 0.3) * r * 0.7, Math.sin(a - 0.3) * r * 0.7 * blink, -0.02]),
                    vAdd(center, [Math.cos(a) * r * 1.35, Math.sin(a) * r * 1.35 * blink, -0.04]),
                    vAdd(center, [Math.cos(a + 0.3) * r * 0.7, Math.sin(a + 0.3) * r * 0.7 * blink, -0.02]),
                    bloomCoreCol, em
                );
            }
            // Sclera, Iris, Pupil facing front & back so it's visible from all angles
            for (const zSign of [1, -1]) {
                const z0 = zSign * 0.05, z1 = zSign * 0.09, z2 = zSign * 0.12;
                for (let i = 0; i < 6; i++) {
                    const a0 = (i / 6) * Math.PI * 2, a1 = ((i + 1) / 6) * Math.PI * 2;
                    addTri(vAdd(center, [0, 0, z0]),
                        vAdd(center, [Math.cos(a0) * r, Math.sin(a0) * r * blink, z0]),
                        vAdd(center, [Math.cos(a1) * r, Math.sin(a1) * r * blink, z0]), white, 0.5);
                    addTri(vAdd(center, [0, 0, z1]),
                        vAdd(center, [Math.cos(a0) * r * 0.55, Math.sin(a0) * r * 0.55 * blink, z1]),
                        vAdd(center, [Math.cos(a1) * r * 0.55, Math.sin(a1) * r * 0.55 * blink, z1]), iris, 0.7);
                    addTri(vAdd(center, [0, 0, z2]),
                        vAdd(center, [Math.cos(a0) * r * 0.25, Math.sin(a0) * r * 0.25 * blink, z2]),
                        vAdd(center, [Math.cos(a1) * r * 0.25, Math.sin(a1) * r * 0.25 * blink, z2]), pupil, 0.0);
                }
            }
        } else if (dna.bloomType === 'crystal_star') {
            for (let i = 0; i < pc; i++) {
                const a = (i / pc) * Math.PI * 2;
                const dir = [Math.cos(a), Math.sin(i * 1.7) * 0.65, Math.sin(a)];
                const tip = vAdd(center, vScale(dir, s * 1.25));
                const side1 = vAdd(center, [-dir[2] * s * 0.25, s * 0.25, dir[0] * s * 0.25]);
                const side2 = vAdd(center, [dir[2] * s * 0.25, -s * 0.25, -dir[0] * s * 0.25]);
                addTri(center, side1, tip, bloomCol, 0.75);
                addTri(center, tip, side2, bloomCoreCol, 0.85);
            }
        } else if (dna.bloomType === 'flytrap') {
            // 3D Carnivorous hinged jaw trap with crimson inner mouth & white teeth!
            const chomp = isDead ? 0.1 : (0.28 + Math.max(0, Math.sin(time * 3.1 + center[0] * 2)) * 0.55);
            const jawCol = leafColMain;
            const mouthCol = isDead ? [85, 58, 52] : bloomCol;
            const toothCol = [240, 234, 218];
            for (const side of [-1, 1]) {
                const ang = side * chomp;
                const xfJ = (v) => vAdd(center, rotZ(v, ang));
                const p0 = xfJ([0, 0, -s * 0.45]);
                const p1 = xfJ([0, 0, s * 0.45]);
                const p2 = xfJ([side * s * 0.55, s * 0.95, s * 0.38]);
                const p3 = xfJ([side * s * 0.55, s * 0.95, -s * 0.38]);
                addQuad(p0, p1, p2, p3, jawCol, 0.05);
                // Crimson interior
                const m2 = xfJ([side * s * 0.46, s * 0.88, s * 0.32]);
                const m3 = xfJ([side * s * 0.46, s * 0.88, -s * 0.32]);
                addQuad(p1, p0, m3, m2, mouthCol, 0.2);
                // Little jagged teeth along rim
                for (let t = -1; t <= 1; t++) {
                    const tz = t * s * 0.22;
                    addTri(
                        xfJ([side * s * 0.52, s * 0.92, tz - s * 0.08]),
                        xfJ([side * s * 0.52, s * 0.92, tz + s * 0.08]),
                        xfJ([side * s * 0.24, s * 1.12, tz]),
                        toothCol, 0.25
                    );
                }
            }
        }
    };

    // -------------------------------------------------------------------------
    // 3. RECURSIVE PROCEDURAL 3D BRANCHING STEMS
    // -------------------------------------------------------------------------
    const addTube = (p0, p1, r0, r1, col) => {
        const sides = 4;
        const dir = vNorm(vSub(p1, p0));
        const up = Math.abs(dir[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
        const right = vNorm(vCross(dir, up));
        const fwd = vNorm(vCross(right, dir));

        for (let i = 0; i < sides; i++) {
            const a0 = (i / sides) * Math.PI * 2;
            const a1 = ((i + 1) / sides) * Math.PI * 2;
            const off0 = vAdd(vScale(right, Math.cos(a0)), vScale(fwd, Math.sin(a0)));
            const off1 = vAdd(vScale(right, Math.cos(a1)), vScale(fwd, Math.sin(a1)));
            addQuad(
                vAdd(p0, vScale(off0, r0)),
                vAdd(p0, vScale(off1, r0)),
                vAdd(p1, vScale(off1, r1)),
                vAdd(p1, vScale(off0, r1)),
                col, dna.bloomGlow * 0.15
            );
        }
    };

    const growBranch = (origin, dir, len, rad, depth) => {
        const segs = 2;
        let cur = origin;
        let curDir = dir;
        for (let s = 0; s < segs; s++) {
            const t = (s + 1) / segs;
            const bend = [
                curDir[0] + swayX * (1.2 - depth * 0.2) + (rng() - 0.5) * dna.asymmetry * 0.45,
                curDir[1] + (isDead ? -0.55 : dna.branchCurvature * 0.35),
                curDir[2] + swayZ * (1.2 - depth * 0.2) + (rng() - 0.5) * dna.asymmetry * 0.45
            ];
            curDir = vNorm(rotY(bend, dna.branchTwist * 0.38));
            const stepLen = (len / segs) * growth;
            const next = vAdd(cur, vScale(curDir, stepLen));
            const r0 = rad * (1 - s * 0.22);
            const r1 = rad * (1 - t * 0.28);
            addTube(cur, next, r0, r1, stemCol);

            // Spawn leaves along stems
            if (rng() < dna.leafDensity) {
                const lYaw = Math.atan2(curDir[0], curDir[2]) + (rng() - 0.5) * 2.2;
                addLeaf(next, lYaw, 0.35 + (rng() - 0.5) * 0.5, 0.75 + depth * 0.15);
            }
            // High-gen floating gap!
            cur = dna.floatingGap > 0.04
                ? vAdd(next, [0, dna.floatingGap * 0.45 * Math.sin(time * 2 + depth), 0])
                : next;
        }

        if (depth <= 1) {
            addBloom(cur, 1.0);
            addLeaf(cur, rng() * Math.PI * 2, 0.5, 0.85);
            return;
        }

        const children = Math.min(4, depth === dna.branchDepth ? dna.symmetry : dna.branchCount);
        for (let c = 0; c < children; c++) {
            const ang = (c / children) * Math.PI * 2 + dna.branchTwist * depth + (rng() - 0.5) * dna.asymmetry;
            const spread = dna.branchSpread * (0.75 + rng() * 0.45);
            const childDir = vNorm([
                curDir[0] * 0.45 + Math.cos(ang) * spread,
                Math.max(-0.35, curDir[1] * 0.7 + 0.45 + dna.branchCurvature * 0.25),
                curDir[2] * 0.45 + Math.sin(ang) * spread
            ]);
            growBranch(cur, childDir, len * 0.68, rad * 0.68, depth - 1);
        }
    };

    const sil = dna.silhouette || 'upright';
    if (sil === 'vine') {
        // Hanging Vines: rise from soil, arch over pot rim, drape gracefully downward!
        const strands = Math.max(3, Math.min(7, dna.symmetry + 1));
        for (let i = 0; i < strands; i++) {
            const ang = (i / strands) * Math.PI * 2 + dna.branchTwist * 0.4;
            const ca = Math.cos(ang), sa = Math.sin(ang);
            const rOut = 0.88 + (rng() - 0.5) * 0.22;
            const len = (1.1 + dna.stemHeight * 0.65) * growth;
            const pts = [
                [ca * 0.15, -0.02 + potBob, sa * 0.15],
                [ca * (rOut * 0.65), 0.35 * growth + potBob, sa * (rOut * 0.65)],
                [ca * rOut, 0.12 * growth + potBob, sa * rOut],
                [ca * (rOut + 0.08 + swayX * 0.4), -len * 0.35 + potBob, sa * (rOut + 0.08 + swayZ * 0.4)],
                [ca * (rOut + 0.04 + swayX * 0.9), -len * 0.85 + potBob, sa * (rOut + 0.04 + swayZ * 0.9)]
            ];
            for (let s = 0; s < pts.length - 1; s++) {
                const r0 = dna.stemThickness * 0.65 * (1 - s * 0.12);
                const r1 = dna.stemThickness * 0.65 * (1 - (s + 1) * 0.12);
                addTube(pts[s], pts[s + 1], r0, r1, stemCol);
                if (s >= 1 && rng() < dna.leafDensity) {
                    addLeaf(pts[s + 1], ang + (rng() - 0.5) * 1.4, -0.35, 0.72);
                }
            }
            addBloom(pts[pts.length - 1], 0.85);
        }
        // Small central crown bloom
        addBloom([0, 0.28 * growth + potBob, 0], 0.75);
    } else if (sil === 'cactus') {
        // Chunky Ribbed Cactus Column + Classic Elbow-Bent Arms!
        const h = (0.95 + dna.stemHeight * 0.6) * growth;
        const r = Math.max(0.18, dna.stemThickness * 1.45);
        const base = [0, -0.02 + potBob, 0];
        const mid  = [swayX * 0.3, h * 0.55 + potBob, swayZ * 0.3];
        const top  = [swayX * 0.6, h + potBob, swayZ * 0.6];
        addTube(base, mid, r, r * 0.95, leafColMain);
        addTube(mid, top, r * 0.95, r * 0.78, leafColTip);
        addBloom(top, 1.0);

        const arms = Math.max(2, Math.min(4, dna.branchCount));
        for (let i = 0; i < arms; i++) {
            const ang = (i / arms) * Math.PI * 2 + dna.branchTwist;
            const ay = (0.32 + (i % 2) * 0.22) * h + potBob;
            const p0 = [0, ay, 0];
            const elbow = [Math.cos(ang) * (r * 2.4), ay + 0.05 * growth, Math.sin(ang) * (r * 2.4)];
            const tip = [elbow[0] + swayX * 0.5, ay + (0.48 + rng() * 0.3) * h, elbow[2] + swayZ * 0.5];
            addTube(p0, elbow, r * 0.62, r * 0.55, leafColMain);
            addTube(elbow, tip, r * 0.55, r * 0.45, leafColTip);
            addBloom(tip, 0.72);
            if (rng() < dna.leafDensity) addLeaf(elbow, ang, 0.2, 0.55);
        }
    } else {
        growBranch([0, -0.02 + potBob, 0], [0, 1, 0], dna.stemHeight, dna.stemThickness, dna.branchDepth);
    }

    // -------------------------------------------------------------------------
    // 4. ORBITERS & COZY / COSMIC AURAS
    // -------------------------------------------------------------------------
    if (dna.orbiter !== 'none' && growth > 0.4) {
        const count = dna.orbiter === 'halo_rings' ? 12 : (dna.orbiter === 'mini_moons' ? 3 : 7);
        for (let i = 0; i < count; i++) {
            const a = (i / count) * Math.PI * 2 + time * (dna.orbiter === 'pollen' ? 0.55 : 1.15);
            const r = dna.orbiter === 'halo_rings' ? 1.35 : (0.95 + (i % 3) * 0.25);
            const y = 0.65 + Math.sin(time * 1.8 + i * 1.4) * 0.45 + (dna.orbiter === 'halo_rings' ? Math.sin(a) * 0.35 : 0);
            const c = [Math.cos(a) * r, y, Math.sin(a) * r];
            const sz = dna.orbiter === 'mini_moons' ? 0.16 : 0.07;
            const oCol = dna.orbiter === 'fireflies' ? [255, 245, 130] :
                         dna.orbiter === 'pollen' ? [255, 232, 160] :
                         dna.orbiter === 'mini_moons' ? hslToRgb((dna.bloomHue + i * 80 + chroma) % 360, 75, 76) :
                         hslToRgb((dna.bloomHue + 120 + chroma) % 360, 90, 72);
            // Tiny low-poly diamond orbiter
            addTri(vAdd(c, [0, sz, 0]), vAdd(c, [-sz, 0, 0]), vAdd(c, [sz, 0, 0]), oCol, 0.95);
            addTri(vAdd(c, [0, -sz, 0]), vAdd(c, [sz, 0, 0]), vAdd(c, [-sz, 0, 0]), oCol, 0.85);
        }
    }

    return tris;
}

// =============================================================================
// HALF-LIFE 1 / GOLDSRC-ESQUE LOW-POLY 3D NPC BUILDER (Faceted, Angular, Jaw-Flap!)
// =============================================================================
export function buildNpcGeometry(npcStyle, time = 0, happyTimer = 0, talkTimer = 0) {
    const tris = [];
    const addTri = (v0, v1, v2, col, emissive = 0) => tris.push({ v0, v1, v2, col, emissive });
    const addQuad = (a, b, c, d, col, emissive = 0) => { addTri(a, b, c, col, emissive); addTri(a, c, d, col, emissive); };

    // Tapered hexagonal/polygonal prism (classic 1998 GoldSrc body/head/limb building block!)
    const addFrustum = (cx, y0, cz, rx0, rz0, y1, rx1, rz1, sides, col, emissive = 0, rotOff = 0) => {
        for (let i = 0; i < sides; i++) {
            const a0 = (i / sides) * Math.PI * 2 + rotOff;
            const a1 = ((i + 1) / sides) * Math.PI * 2 + rotOff;
            const p00 = [cx + Math.cos(a0) * rx0, y0, cz + Math.sin(a0) * rz0];
            const p10 = [cx + Math.cos(a1) * rx0, y0, cz + Math.sin(a1) * rz0];
            const p11 = [cx + Math.cos(a1) * rx1, y1, cz + Math.sin(a1) * rz1];
            const p01 = [cx + Math.cos(a0) * rx1, y1, cz + Math.sin(a0) * rz1];
            addQuad(p00, p10, p11, p01, col, emissive);
        }
    };

    const addCap = (cx, y, cz, rx, rz, sides, col, flip = false, emissive = 0, rotOff = 0) => {
        const ctr = [cx, y, cz];
        for (let i = 0; i < sides; i++) {
            const a0 = (i / sides) * Math.PI * 2 + rotOff;
            const a1 = ((i + 1) / sides) * Math.PI * 2 + rotOff;
            const p0 = [cx + Math.cos(a0) * rx, y, cz + Math.sin(a0) * rz];
            const p1 = [cx + Math.cos(a1) * rx, y, cz + Math.sin(a1) * rz];
            if (flip) addTri(ctr, p1, p0, col, emissive);
            else addTri(ctr, p0, p1, col, emissive);
        }
    };

    const addBox = (cx, cy, cz, sx, sy, sz, col, emissive = 0) => {
        const x0 = cx - sx / 2, x1 = cx + sx / 2;
        const y0 = cy - sy / 2, y1 = cy + sy / 2;
        const z0 = cz - sz / 2, z1 = cz + sz / 2;
        const p000 = [x0, y0, z0], p100 = [x1, y0, z0], p110 = [x1, y1, z0], p010 = [x0, y1, z0];
        const p001 = [x0, y0, z1], p101 = [x1, y0, z1], p111 = [x1, y1, z1], p011 = [x0, y1, z1];
        addQuad(p001, p101, p111, p011, col, emissive);
        addQuad(p100, p000, p010, p110, col, emissive);
        addQuad(p010, p011, p111, p110, col, emissive);
        addQuad(p000, p100, p101, p001, col, emissive);
        addQuad(p101, p100, p110, p111, col, emissive);
        addQuad(p000, p001, p011, p010, col, emissive);
    };

    const addCone = (cx, y0, cz, rad, h, sides, col, emissive = 0) => {
        const tip = [cx, y0 + h, cz];
        for (let i = 0; i < sides; i++) {
            const a0 = (i / sides) * Math.PI * 2;
            const a1 = ((i + 1) / sides) * Math.PI * 2;
            addTri([cx + Math.cos(a0) * rad, y0, cz + Math.sin(a0) * rad],
                   [cx + Math.cos(a1) * rad, y0, cz + Math.sin(a1) * rad], tip, col, emissive);
        }
    };

    const s = npcStyle || {};
    const robe = s.robe || [205, 208, 204];       // Lab-coat / jacket tone
    const shirt = s.shirt || [164, 174, 178];     // Undershirt
    const trim = s.trim || [148, 42, 42];         // Tie / lapel accent
    const skin = s.skin || [218, 180, 150];       // Slightly desaturated 1998 GoldSrc skin
    const skinDark = [Math.round(skin[0] * 0.80), Math.round(skin[1] * 0.78), Math.round(skin[2] * 0.78)];
    const hair = s.hair || [178, 174, 168];
    const hatCol = s.hatCol || [68, 62, 56];
    const hatType = s.hat || 'scientist';

    // Subtle stiff GoldSrc idle sway & head look-around
    const jump = happyTimer > 0 ? Math.abs(Math.sin(happyTimer * 10)) * 0.16 : 0;
    const breath = Math.sin(time * 2.1) * 0.025 + jump;
    const headYaw = Math.sin(time * 0.85) * 0.16;
    const headPitch = Math.sin(time * 1.3) * 0.06;
    // Classic Half-Life 1 hinged jaw flap when talking!
    const talking = (talkTimer > 0 || happyTimer > 0);
    const jawDrop = talking ? (0.04 + Math.abs(Math.sin(time * 18)) * 0.09) : 0.0;

    // 1. ANGULAR SLOPED TORSO (Waist -> Broad Shoulders -> Tapered Collar)
    addFrustum(0, -0.95 + breath * 0.4, 0, 0.36, 0.22, -0.05 + breath * 0.6, 0.56, 0.28, 6, robe, 0, Math.PI / 6);
    // Sloped shoulder cap
    addFrustum(0, -0.05 + breath * 0.6, 0, 0.56, 0.28, 0.14 + breath * 0.7, 0.24, 0.18, 6, robe, 0, Math.PI / 6);
    // V-neck undershirt + GoldSrc necktie!
    addTri([-0.16, 0.10 + breath * 0.7, 0.24], [0.16, 0.10 + breath * 0.7, 0.24], [0, -0.34 + breath * 0.6, 0.30], shirt);
    addTri([-0.05, 0.06 + breath * 0.7, 0.27], [0.05, 0.06 + breath * 0.7, 0.27], [0, -0.44 + breath * 0.6, 0.31], trim, 0.1);
    // Sharp coat lapels
    addTri([-0.26, 0.06 + breath * 0.7, 0.25], [-0.14, 0.11 + breath * 0.7, 0.26], [-0.04, -0.30 + breath * 0.6, 0.30], [robe[0] * 0.88 | 0, robe[1] * 0.88 | 0, robe[2] * 0.88 | 0]);
    addTri([0.14, 0.11 + breath * 0.7, 0.26], [0.26, 0.06 + breath * 0.7, 0.25], [0.04, -0.30 + breath * 0.6, 0.30], [robe[0] * 0.88 | 0, robe[1] * 0.88 | 0, robe[2] * 0.88 | 0]);

    // 2. ARTICULATED ANGULAR ARMS (Upper arm + Elbow + Forearm gesturing)
    for (const side of [-1, 1]) {
        const gesture = (talking && side === 1) ? Math.sin(time * 6) * 0.14 : (happyTimer > 0 ? 0.24 : 0);
        const shX = side * 0.50, shY = -0.02 + breath * 0.65;
        const elX = side * 0.58, elY = -0.44 + breath * 0.6 + gesture * 0.5;
        const haX = side * 0.42, haY = -0.48 + breath * 0.6 + gesture;
        // Upper arm
        addFrustum(shX, elY, 0.02, 0.11, 0.11, shY, 0.14, 0.13, 5, robe);
        // Forearm angled slightly forward
        addBox((elX + haX) * 0.5, (elY + haY) * 0.5, 0.18, 0.16, 0.16, 0.36, robe);
        // Angular low-poly hand
        addBox(haX, haY, 0.38, 0.15, 0.12, 0.16, skin);
    }

    // 3. DISTINCT GAUNT NECK
    const neckY = 0.12 + breath * 0.75;
    addFrustum(0, neckY, 0, 0.15, 0.14, neckY + 0.20, 0.14, 0.13, 6, skinDark);

    // 4. CHISELED HALF-LIFE 1 FACETED HEAD (with jaw, brow ridge, cheekbones & pointed nose!)
    const headBaseY = neckY + 0.16;
    const headTris = [];
    const hTri = (a, b, c, col, em = 0) => headTris.push({ v0: a, v1: b, v2: c, col, emissive: em });
    const hQuad = (a, b, c, d, col, em = 0) => { hTri(a, b, c, col, em); hTri(a, c, d, col, em); };

    // Helper to build head in local head-space, then rotate by headYaw/headPitch!
    const hFrustum = (y0, rx0, rz0, y1, rx1, rz1, col, em = 0) => {
        const sides = 6;
        for (let i = 0; i < sides; i++) {
            const a0 = (i / sides) * Math.PI * 2 + Math.PI / 6;
            const a1 = ((i + 1) / sides) * Math.PI * 2 + Math.PI / 6;
            hQuad(
                [Math.cos(a0) * rx0, y0, Math.sin(a0) * rz0],
                [Math.cos(a1) * rx0, y0, Math.sin(a1) * rz0],
                [Math.cos(a1) * rx1, y1, Math.sin(a1) * rz1],
                [Math.cos(a0) * rx1, y1, Math.sin(a0) * rz1],
                col, em
            );
        }
    };

    // Chin / Lower Jaw (flaps down when talking!)
    hFrustum(0.0 - jawDrop, 0.15, 0.16, 0.17 - jawDrop * 0.4, 0.25, 0.24, skinDark);
    // Mouth interior dark slit when jaw opens
    if (jawDrop > 0.02) {
        hQuad([-0.10, 0.11 - jawDrop, 0.22], [0.10, 0.11 - jawDrop, 0.22], [0.09, 0.17, 0.24], [-0.09, 0.17, 0.24], [38, 18, 20]);
    } else {
        // Stern closed GoldSrc mouth line
        hQuad([-0.10, 0.13, 0.23], [0.10, 0.13, 0.23], [0.10, 0.15, 0.23], [-0.10, 0.15, 0.23], [88, 56, 52]);
    }
    // Mid-face / Cheekbones -> Brow -> Cranium dome
    hFrustum(0.16, 0.25, 0.24, 0.40, 0.29, 0.29, skin);
    hFrustum(0.40, 0.29, 0.29, 0.56, 0.26, 0.27, skin);
    hFrustum(0.56, 0.26, 0.27, 0.64, 0.14, 0.16, hatType === 'scientist' ? skin : hair);

    // Pronounced angular Half-Life nose pyramid!
    const nTip = [0, 0.24, 0.37];
    hTri([-0.06, 0.22, 0.26], [0.06, 0.22, 0.26], nTip, skinDark);
    hTri([-0.06, 0.22, 0.26], nTip, [0, 0.37, 0.28], skin);
    hTri([0.06, 0.22, 0.26], [0, 0.37, 0.28], nTip, skin);

    // Recessed brow ridge & shadowed eye sockets!
    hQuad([-0.22, 0.37, 0.26], [0.22, 0.37, 0.26], [0.20, 0.42, 0.29], [-0.20, 0.42, 0.29], skinDark);
    const blink = Math.sin(time * 1.9 + 1.2) > 0.96;
    const eyeCol = s.glowEyes || [24, 24, 30];
    const eyeEm = s.glowEyes ? 0.9 : 0;
    const eyH = blink ? 0.015 : 0.055;
    for (const sx of [-0.11, 0.11]) {
        // Sclera + dark pupil
        if (!s.glowEyes) hQuad([sx - 0.055, 0.31, 0.275], [sx + 0.055, 0.31, 0.275], [sx + 0.055, 0.31 + eyH, 0.275], [sx - 0.055, 0.31 + eyH, 0.275], [225, 224, 218]);
        hQuad([sx - 0.03, 0.315, 0.285], [sx + 0.03, 0.315, 0.285], [sx + 0.03, 0.315 + eyH * 0.8, 0.285], [sx - 0.03, 0.315 + eyH * 0.8, 0.285], eyeCol, eyeEm);
    }

    // Side angular ears
    for (const side of [-1, 1]) {
        hTri([side * 0.27, 0.24, 0.0], [side * 0.33, 0.31, -0.02], [side * 0.27, 0.37, 0.0], skinDark);
    }

    // Thick 1998 Scientist Spectacles / Goggles
    if (s.glasses) {
        const gCol = [48, 44, 42];
        const lens = [165, 210, 225];
        for (const sx of [-0.11, 0.11]) {
            hQuad([sx - 0.08, 0.29, 0.30], [sx + 0.08, 0.29, 0.30], [sx + 0.08, 0.39, 0.30], [sx - 0.08, 0.39, 0.30], lens, 0.35);
            hQuad([sx - 0.09, 0.38, 0.31], [sx + 0.09, 0.38, 0.31], [sx + 0.09, 0.40, 0.31], [sx - 0.09, 0.40, 0.31], gCol);
        }
        hQuad([-0.03, 0.34, 0.31], [0.03, 0.34, 0.31], [0.03, 0.36, 0.31], [-0.03, 0.36, 0.31], gCol);
    }

    // Angular GoldSrc Beard / Mustache
    if (s.beard) {
        hTri([-0.19, 0.14 - jawDrop, 0.23], [0.19, 0.14 - jawDrop, 0.23], [0, -0.16 - jawDrop, 0.25], s.beard);
        hTri([-0.14, 0.20, 0.27], [0.14, 0.20, 0.27], [0, 0.15, 0.30], s.beard);
    }

    // Hair / Headgear in local head-space
    if (hatType === 'scientist') {
        // Iconic Half-Life Einstein / Walter white hair tufts on sides & back!
        for (const side of [-1, 1]) {
            hQuad([side * 0.26, 0.34, -0.22], [side * 0.38, 0.42, -0.02], [side * 0.32, 0.56, 0.06], [side * 0.24, 0.50, -0.24], hair);
        }
    } else if (hatType === 'chef') {
        hFrustum(0.54, 0.28, 0.28, 0.66, 0.30, 0.30, [242, 238, 230]);
        hFrustum(0.66, 0.32, 0.32, 0.94, 0.26, 0.26, [250, 246, 240]);
    } else if (hatType === 'witch' || hatType === 'wizard') {
        hFrustum(0.50, 0.56, 0.56, 0.54, 0.30, 0.30, hatCol);
        hFrustum(0.54, 0.28, 0.28, 1.15, 0.02, 0.02, hatCol, hatType === 'wizard' ? 0.2 : 0);
    } else if (hatType === 'hood') {
        hFrustum(0.10, 0.35, 0.34, 0.66, 0.32, 0.32, hatCol);
        hFrustum(0.66, 0.32, 0.32, 0.88, 0.05, 0.08, hatCol);
    } else if (hatType === 'crown') {
        hFrustum(0.52, 0.28, 0.28, 0.72, 0.31, 0.31, [242, 204, 56], 0.45);
    } else if (hatType === 'straw') {
        hFrustum(0.50, 0.58, 0.58, 0.54, 0.28, 0.28, [224, 194, 118]);
        hFrustum(0.54, 0.28, 0.28, 0.72, 0.24, 0.24, [210, 176, 98]);
    } else if (hatType === 'mushroom') {
        hFrustum(0.46, 0.54, 0.54, 0.86, 0.06, 0.06, hatCol, 0.25);
    } else {
        // Security-guard / merchant peaked cap
        hFrustum(0.50, 0.29, 0.29, 0.66, 0.25, 0.25, hatCol);
        hQuad([-0.24, 0.50, 0.24], [0.24, 0.50, 0.24], [0.20, 0.48, 0.44], [-0.20, 0.48, 0.44], [32, 32, 36]);
    }

    // Transform local head triangles into world NPC space
    const xfHead = (v) => {
        let p = rotX(v, headPitch);
        p = rotY(p, headYaw);
        return [p[0], p[1] + headBaseY, p[2]];
    };
    for (const ht of headTris) {
        addTri(xfHead(ht.v0), xfHead(ht.v1), xfHead(ht.v2), ht.col, ht.emissive);
    }

    return tris;
}

// =============================================================================
// PS1 3D SOFTWARE RASTERIZER (Unified Single-Canvas Viewport + Full-Frame Dither)
// =============================================================================
export class PS1Renderer {
    constructor(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d', { willReadFrequently: true });
        this.lightDir = vNorm([0.55, 0.78, 0.45]);
    }

    projectAndDrawTris(tris, vx, vy, vw, vh, camDist, fov, cx, cy, rotAngleY, tiltX, yOffset = -0.25) {
        const ctx = this.ctx;
        const projected = [];
        for (let i = 0; i < tris.length; i++) {
            const tr = tris[i];
            const transform = (v) => {
                let p = rotY(v, rotAngleY);
                p = rotX(p, tiltX);
                return [p[0], p[1] + yOffset, p[2] + camDist];
            };
            const p0 = transform(tr.v0);
            const p1 = transform(tr.v1);
            const p2 = transform(tr.v2);
            if (p0[2] <= 0.3 || p1[2] <= 0.3 || p2[2] <= 0.3) continue;

            const e1 = vSub(p1, p0);
            const e2 = vSub(p2, p0);
            const n = vNorm(vCross(e1, e2));
            const ndl = Math.abs(vDot(n, this.lightDir));
            const shade = Math.min(1.18, 0.42 + ndl * 0.65 + tr.emissive * 0.55);

            const s0x = Math.round(cx + (p0[0] / p0[2]) * fov);
            const s0y = Math.round(cy - (p0[1] / p0[2]) * fov);
            const s1x = Math.round(cx + (p1[0] / p1[2]) * fov);
            const s1y = Math.round(cy - (p1[1] / p1[2]) * fov);
            const s2x = Math.round(cx + (p2[0] / p2[2]) * fov);
            const s2y = Math.round(cy - (p2[1] / p2[2]) * fov);

            const depth = (p0[2] + p1[2] + p2[2]) / 3;
            const r = Math.min(255, Math.round(tr.col[0] * shade));
            const g = Math.min(255, Math.round(tr.col[1] * shade));
            const b = Math.min(255, Math.round(tr.col[2] * shade));

            projected.push({ s0x, s0y, s1x, s1y, s2x, s2y, depth, fill: `rgb(${r},${g},${b})` });
        }

        projected.sort((a, b) => b.depth - a.depth);
        for (let i = 0; i < projected.length; i++) {
            const p = projected[i];
            ctx.fillStyle = p.fill;
            ctx.beginPath();
            ctx.moveTo(p.s0x, p.s0y);
            ctx.lineTo(p.s1x, p.s1y);
            ctx.lineTo(p.s2x, p.s2y);
            ctx.closePath();
            ctx.fill();
        }
    }

    renderInViewport(plant, rotAngleY, tiltX, time, vx, vy, vw, vh, options = {}) {
        const ctx = this.ctx;
        const isThumb = !!options.isThumb;
        const isShop = !!options.isShop;

        ctx.save();
        ctx.beginPath();
        ctx.rect(vx, vy, vw, vh);
        ctx.clip();

        // 1. Cozy PS1 Sunlit Greenhouse / Storefront Backdrop
        if (isThumb) {
            const bg = ctx.createLinearGradient(vx, vy, vx, vy + vh);
            bg.addColorStop(0, '#2c362c');
            bg.addColorStop(1, '#1c1814');
            ctx.fillStyle = bg;
            ctx.fillRect(vx, vy, vw, vh);
        } else {
            const isCosmic = plant.gen >= 8 || plant.dna.chromaticShift > 0.35;
            // Gentle 90-second PS1 Day -> Sunset -> Twilight Dusk cycle!
            const dusk = (Math.sin(time * 0.07 - 0.6) + 1) * 0.5; // 0 = bright day, 1 = cozy dusk
            const sky = ctx.createLinearGradient(vx, vy, vx, vy + vh * 0.72);
            if (isShop) {
                sky.addColorStop(0, '#3a2b22');
                sky.addColorStop(0.6, '#573d2c');
                sky.addColorStop(1, '#78553a');
            } else if (isCosmic) {
                sky.addColorStop(0, '#22183b');
                sky.addColorStop(0.55, '#3b2454');
                sky.addColorStop(1, '#523461');
            } else {
                const lerpCol = (c1, c2, t) => {
                    const r = Math.round(c1[0] + (c2[0] - c1[0]) * t);
                    const g = Math.round(c1[1] + (c2[1] - c1[1]) * t);
                    const b = Math.round(c1[2] + (c2[2] - c1[2]) * t);
                    return `rgb(${r},${g},${b})`;
                };
                sky.addColorStop(0, lerpCol([88, 122, 108], [34, 32, 62], dusk));
                sky.addColorStop(0.55, lerpCol([148, 174, 142], [74, 52, 86], dusk));
                sky.addColorStop(1, lerpCol([216, 204, 158], [148, 92, 94], dusk));
            }
            ctx.fillStyle = sky;
            ctx.fillRect(vx, vy, vw, vh);

            if (isShop) {
                ctx.fillStyle = '#291c14';
                ctx.fillRect(vx, vy + Math.floor(vh * 0.25), vw, 4);
                ctx.fillRect(vx, vy + Math.floor(vh * 0.48), vw, 4);
                const bottleCols = ['#78d4a2', '#6ec4e8', '#ff94b2', '#c98aff', '#ffd66b'];
                for (let i = 0; i < 5; i++) {
                    const bx = vx + 26 + i * 62;
                    ctx.fillStyle = bottleCols[i];
                    ctx.fillRect(bx, vy + Math.floor(vh * 0.25) - 10, 6, 10);
                    ctx.fillStyle = '#efe7d6';
                    ctx.fillRect(bx + 2, vy + Math.floor(vh * 0.25) - 12, 2, 2);
                }
            } else {
                // Twinkling pixel stars at dusk / cosmic!
                if (dusk > 0.55 || isCosmic) {
                    const alpha = isCosmic ? 0.8 : (dusk - 0.55) * 1.8;
                    ctx.fillStyle = `rgba(255, 244, 210, ${alpha.toFixed(2)})`;
                    for (let s = 0; s < 14; s++) {
                        const sx = vx + ((s * 53 + 17) % vw);
                        const sy = vy + ((s * 29 + 11) % Math.floor(vh * 0.55));
                        if (Math.sin(time * 2.5 + s * 1.7) > -0.2) ctx.fillRect(sx, sy, 2, 2);
                    }
                }
                // Warm diagonal sunbeam & drifting dust motes during daytime!
                if (dusk < 0.65 && !isCosmic) {
                    const beamA = (0.14 * (1 - dusk / 0.65)).toFixed(3);
                    ctx.fillStyle = `rgba(255, 242, 195, ${beamA})`;
                    ctx.beginPath();
                    ctx.moveTo(vx + vw * 0.12, vy);
                    ctx.lineTo(vx + vw * 0.46, vy);
                    ctx.lineTo(vx + vw * 0.78, vy + vh * 0.75);
                    ctx.lineTo(vx + vw * 0.36, vy + vh * 0.75);
                    ctx.closePath();
                    ctx.fill();

                    ctx.fillStyle = 'rgba(255, 248, 215, 0.55)';
                    for (let m = 0; m < 8; m++) {
                        const mx = vx + ((m * 47 + time * 5 + Math.sin(time + m) * 8) % vw);
                        const my = vy + ((m * 31 + Math.cos(time * 0.7 + m) * 10 + 18) % Math.floor(vh * 0.64));
                        ctx.fillRect(Math.round(mx), Math.round(my), 1, 1);
                    }
                }
                // Greenhouse window mullions
                ctx.fillStyle = isCosmic || dusk > 0.6 ? 'rgba(18,12,32,0.45)' : 'rgba(56,42,30,0.28)';
                ctx.fillRect(vx + Math.floor(vw * 0.5) - 3, vy, 6, Math.floor(vh * 0.70));
                ctx.fillRect(vx, vy + Math.floor(vh * 0.36), vw, 5);
            }

            // Wooden Sill / Shop Counter
            if (isShop && options.npcStyle) {
                // Draw Half-Life 1 / GoldSrc low-poly Customer NPC standing BEHIND the shop counter!
                const npcTris = buildNpcGeometry(options.npcStyle, time, options.npcHappy || 0, options.npcTalk || 0);
                const npcRot = -0.22 + Math.sin(time * 0.65) * 0.12;
                this.projectAndDrawTris(
                    npcTris, vx, vy, vw, vh,
                    4.6, vh * 1.18,
                    vx + vw * 0.71, vy + vh * 0.60,
                    npcRot, 0.08, -0.08
                );
            }

            const wood = ctx.createLinearGradient(vx, vy + vh * 0.68, vx, vy + vh);
            wood.addColorStop(0, '#785032');
            wood.addColorStop(0.2, '#5c3b23');
            wood.addColorStop(1, '#331f12');
            ctx.fillStyle = wood;
            ctx.fillRect(vx, vy + Math.floor(vh * 0.68), vw, Math.ceil(vh * 0.34));

            // Soft pot shadow
            const potCenterX = (isShop && options.npcStyle) ? (vx + vw * 0.33) : (vx + vw * 0.5);
            ctx.fillStyle = 'rgba(18, 10, 6, 0.40)';
            ctx.beginPath();
            ctx.ellipse(potCenterX, vy + vh * 0.78, vw * 0.15, vh * 0.048, 0, 0, Math.PI * 2);
            ctx.fill();
        }

        // 2. Build & Project 3D Plant Triangles with PS1 Integer Vertex Snapping
        const tris = buildPlantGeometry(plant, time);
        const camDist = isThumb ? 4.9 : (isShop && options.npcStyle ? 5.15 : 4.65);
        const fov = isThumb ? (vw * 1.12) : (vh * 1.24);
        const cx = (isShop && options.npcStyle) ? (vx + vw * 0.33) : (vx + vw * 0.5);
        const cy = vy + (isThumb ? vh * 0.63 : vh * 0.61);

        this.projectAndDrawTris(tris, vx, vy, vw, vh, camDist, fov, cx, cy, rotAngleY, tiltX, -0.25);

        ctx.restore();
    }
}

// Unified Full-Screen PS1 15-Bit Color Quantization + 4x4 Bayer Dithering + Subtle Scanlines
export function applyPS1PostProcess(ctx, W, H, enableDither = true) {
    if (!enableDither) return;
    const img = ctx.getImageData(0, 0, W, H);
    const d = img.data;
    for (let y = 0; y < H; y++) {
        const row = BAYER4[y & 3];
        const scan = (y & 1) === 1 ? 0.91 : 1.0;
        for (let x = 0; x < W; x++) {
            const idx = (y * W + x) * 4;
            const bias = (row[x & 3] - 7.5) * 1.25;
            d[idx]     = Math.max(0, Math.min(255, (((d[idx]     + bias) & 0xF8) * scan) | 0));
            d[idx + 1] = Math.max(0, Math.min(255, (((d[idx + 1] + bias) & 0xF8) * scan) | 0));
            d[idx + 2] = Math.max(0, Math.min(255, (((d[idx + 2] + bias) & 0xF8) * scan) | 0));
        }
    }
    ctx.putImageData(img, 0, 0);
}
