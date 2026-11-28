// Writes the film's music: an original groove synthesised from scratch (no samples and no
// existing melody, so there is nothing to license).
//   node tools/score.mjs      -> public/score.wav
//
// It reads the panels from film.json, so the music always matches the cuts: a quiet first
// panel, the drop when the second panel arrives, a hit on every cut, a note as each list
// item pops in, and a held chord under the last panel.
//
// 112.5 BPM, so a beat is exactly 16 video frames and a bar is 64 (see src/kit.tsx).
// The sound is a log-drum bass, shakers, a rim, claps and soft electric-piano chords in A minor.
// To change the feel, edit CHORDS, ROOTS and LINE, or the instruments below.
import fs from 'node:fs';

const film = JSON.parse(fs.readFileSync('film.json', 'utf8'));

const RATE = 44100;
const BEAT = 16 / 30; // seconds
const STEP = BEAT / 4;
const BAR = BEAT * 4;
const SWING = 0.014;
const TAU = Math.PI * 2;

// Where each panel starts, in bars.
const starts = [];
let total = 0;
for (const panel of film.panels) {
    starts.push(total);
    total += panel.bars;
}
const DROP = starts[1] ?? 0; // the groove starts with the second panel
const END = starts[starts.length - 1]; // the last panel gets the held chord
const CUTS = starts.slice(1);
const LENGTH = total * BAR;

const size = Math.ceil(LENGTH * RATE);
const bus = () => ({ left: new Float32Array(size), right: new Float32Array(size) });
const master = bus();
const send = bus();

const midi = note => 440 * 2 ** ((note - 69) / 12);

let seed = 31;
function noise() {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 2 ** 31 - 1;
}

function lowpass(cutoff) {
    let y = 0;
    return (x, sweep = cutoff) => {
        const rc = 1 / (TAU * sweep);
        y += (1 / RATE / (rc + 1 / RATE)) * (x - y);
        return y;
    };
}

function highpass(cutoff) {
    const rc = 1 / (TAU * cutoff);
    const a = rc / (rc + 1 / RATE);
    let y = 0;
    let previous = 0;
    return x => {
        y = a * (y + x - previous);
        previous = x;
        return y;
    };
}

// Adds a voice at `time`. `voice(t)` returns one sample; pan runs from -1 (left) to 1 (right).
function add(time, length, pan, voice, echo = 0) {
    const start = Math.round(time * RATE);
    const count = Math.round(length * RATE);
    const gainLeft = Math.cos(((pan + 1) * Math.PI) / 4);
    const gainRight = Math.sin(((pan + 1) * Math.PI) / 4);
    for (let i = 0; i < count; i++) {
        const index = start + i;
        if (index < 0) continue;
        if (index >= size) break;
        const value = voice(i / RATE);
        master.left[index] += value * gainLeft;
        master.right[index] += value * gainRight;
        if (echo) {
            send.left[index] += value * gainLeft * echo;
            send.right[index] += value * gainRight * echo;
        }
    }
}

const attack = (t, seconds) => (t < seconds ? t / seconds : 1);
const at = (bar, step) => bar * BAR + step * STEP + (step % 2 ? SWING : 0);

// ---------- Instruments ----------

// The log drum: a bass note that starts high and drops onto its pitch, pushed until it growls.
function logDrum(time, note, level = 0.5, length = 0.42) {
    const f = midi(note);
    add(time, length, 0, t => {
        const phase = TAU * (f * t + ((f * 1.3) / 38) * (1 - Math.exp(-38 * t)));
        const env = attack(t, 0.003) * Math.exp(-5.5 * t) * Math.min(1, (length - t) * 30);
        return Math.tanh((Math.sin(phase) + Math.sin(phase * 2) * 0.35) * 2.2) * env * level;
    });
}

function kick(time, level = 0.55) {
    add(time, 0.35, 0, t => {
        const phase = TAU * (46 * t + (90 / 32) * (1 - Math.exp(-32 * t)));
        return Math.sin(phase) * Math.exp(-10 * t) * attack(t, 0.002) * level;
    });
}

function shaker(time, level) {
    const hp = highpass(5600);
    add(time, 0.08, 0.4, t => hp(noise()) * (1 - Math.exp(-380 * t)) * Math.exp(-48 * t) * level);
}

function rim(time, level = 0.26) {
    const hp = highpass(1200);
    add(time, 0.07, -0.3, t => (Math.sin(TAU * 1700 * t) * 0.5 + hp(noise()) * 0.5) * Math.exp(-75 * t) * level, 0.2);
}

function clap(time, level = 0.3) {
    const hp = highpass(900);
    const lp = lowpass(3800);
    add(
        time,
        0.3,
        0.1,
        t => {
            let env = 0;
            for (const burst of [0, 0.01, 0.02]) {
                if (t >= burst) env = Math.max(env, Math.exp(-(t - burst) * (burst === 0.02 ? 17 : 240)));
            }
            return lp(hp(noise())) * env * level;
        },
        0.2
    );
}

// A soft electric piano: a bell-like start over a warm body, with a slow wobble.
function keys(time, notes, length, level = 0.05) {
    notes.forEach((note, voice) => {
        const f = midi(note);
        add(
            time,
            length + 0.4,
            (voice - (notes.length - 1) / 2) * 0.3,
            t => {
                const env = attack(t, 0.006) * (t < length ? Math.exp(-1.6 * t) : Math.exp(-1.6 * length) * Math.exp(-(t - length) * 9));
                const wobble = 1 + 0.12 * Math.sin(TAU * 5.2 * t);
                const body = Math.sin(TAU * f * t) + Math.sin(TAU * f * 2 * t) * 0.22;
                const bell = Math.sin(TAU * f * 4 * t) * 0.3 * Math.exp(-12 * t);
                return (body + bell) * env * wobble * level;
            },
            0.35
        );
    });
}

// A short pluck, played as each list item pops in.
function tick(time, note, level = 0.12, pan = 0) {
    const f = midi(note);
    add(time, 0.5, pan, t => (Math.sin(TAU * f * t) + Math.sin(TAU * f * 3 * t) * 0.2) * Math.exp(-11 * t) * attack(t, 0.002) * level, 0.4);
}

// The hit on a cut: a low thump with a burst of filtered noise.
function hit(time, level = 0.5) {
    const lp = lowpass(2600);
    add(
        time,
        0.7,
        0,
        t => {
            const sub = Math.sin(TAU * (40 * t + (70 / 20) * (1 - Math.exp(-20 * t)))) * Math.exp(-6 * t);
            return (sub * 0.9 + lp(noise()) * Math.exp(-9 * t) * 0.5) * attack(t, 0.002) * level;
        },
        0.25
    );
}

// Noise that rises into a cut.
function swell(until, length = 0.5, level = 0.09) {
    const lp = lowpass(800);
    const hp = highpass(500);
    add(until - length, length, 0, t => {
        const amount = t / length;
        return hp(lp(noise(), 600 + amount * amount * 7000)) * amount * amount * level;
    });
}

// ---------- The tune ----------

// A minor: Am9, Fmaj9, Dm9, Em7, one chord per bar.
const CHORDS = [
    [57, 60, 64, 67, 71],
    [53, 57, 60, 64, 67],
    [50, 53, 57, 60, 64],
    [52, 55, 59, 62, 66]
];
const ROOTS = [45, 41, 50, 52];
// The log drum's line: [16th step, semitones above the root].
const LINE = [
    [0, 0],
    [3, 0],
    [6, 7],
    [8, 0],
    [11, 10],
    [14, 7]
];
// The notes list items climb through, an A minor pentatonic scale.
const SCALE = [69, 72, 76, 79, 81, 84, 88, 91];

// Before the drop: the chord alone, the shaker creeping in over the last half bar, and a swell.
keys(0, CHORDS[0], BAR * 0.9, 0.07);
if (DROP >= 0.5) {
    for (let step = 0; step < 8; step++) {
        shaker(DROP * BAR - (8 - step) * STEP, 0.03 + step * 0.012);
    }
    swell(DROP * BAR, 0.9, 0.12);
}

// The groove, in whole bars from the drop to the last panel.
for (let bar = DROP; bar + 1 <= END + 0.001; bar++) {
    const count = Math.round(bar - DROP);
    const chord = count % 4;
    const root = ROOTS[chord];

    for (const [step, interval] of LINE) {
        logDrum(at(bar, step), root + interval, step === 0 ? 0.55 : 0.42);
    }
    kick(at(bar, 0));
    kick(at(bar, 8), 0.45);
    for (let step = 0; step < 16; step++) {
        shaker(at(bar, step), step % 4 === 2 ? 0.15 : 0.07);
    }
    [3, 6, 10, 12].forEach(step => rim(at(bar, step)));
    if (count >= 2) {
        clap(at(bar, 4));
        clap(at(bar, 12));
    }
    // Electric piano on the offbeats, the top of the chord answering the bass.
    keys(at(bar, 2), CHORDS[chord], 0.5);
    keys(at(bar, 10), CHORDS[chord].slice(1), 0.7, 0.045);
}

// A note as each list item pops in: the same timing as the list panel in src/Film.tsx.
film.panels.forEach((panel, index) => {
    if (panel.kind !== 'list') return;
    panel.items.forEach((_, item) => {
        tick(starts[index] * BAR + (1.5 + item * 0.5) * BEAT, SCALE[item % SCALE.length], 0.11, item % 2 ? 0.5 : -0.5);
    });
});

// A hit on every cut, with a swell into it.
for (const cut of CUTS) {
    hit(cut * BAR, cut === DROP ? 0.6 : 0.4);
    if (cut !== DROP) swell(cut * BAR, 0.4, 0.07);
}

// The last panel: one more log drum, then the home chord held while the shaker fades.
if (END > DROP) {
    logDrum(END * BAR, 45, 0.6, 0.8);
    keys(END * BAR, [57, 60, 64, 67, 71, 76], LENGTH - END * BAR, 0.085);
    tick(END * BAR + BEAT * 1.5, 88, 0.1, -0.4);
    tick(END * BAR + BEAT * 2, 91, 0.1, 0.4);
    tick(END * BAR + BEAT * 2.75, 96, 0.1, 0);
    for (let step = 0; step < 16; step++) {
        shaker(at(END, step), (step % 4 === 2 ? 0.12 : 0.06) * (1 - step / 18));
    }
}

// ---------- Echo, level and file ----------

const delay = Math.round(BEAT * 0.75 * RATE);
const wet = bus();
for (let i = delay; i < size; i++) {
    wet.left[i] = send.left[i - delay] + wet.right[i - delay] * 0.35;
    wet.right[i] = send.right[i - delay] * 0.9 + wet.left[i - delay] * 0.35;
}

// Soft-clip the mix and fade the last 1.4 seconds out.
const fadeFrom = LENGTH - 1.4;
const data = Buffer.alloc(size * 4);
for (let i = 0; i < size; i++) {
    const t = i / RATE;
    let gain = 1.15;
    if (t > fadeFrom) gain *= Math.cos(((t - fadeFrom) / (LENGTH - fadeFrom)) * (Math.PI / 2)) ** 2;
    const left = Math.tanh((master.left[i] + wet.left[i] * 0.55) * gain);
    const right = Math.tanh((master.right[i] + wet.right[i] * 0.55) * gain);
    data.writeInt16LE(Math.round(left * 32000), i * 4);
    data.writeInt16LE(Math.round(right * 32000), i * 4 + 2);
}

const header = Buffer.alloc(44);
header.write('RIFF', 0);
header.writeUInt32LE(36 + data.length, 4);
header.write('WAVE', 8);
header.write('fmt ', 12);
header.writeUInt32LE(16, 16);
header.writeUInt16LE(1, 20);
header.writeUInt16LE(2, 22);
header.writeUInt32LE(RATE, 24);
header.writeUInt32LE(RATE * 4, 28);
header.writeUInt16LE(4, 32);
header.writeUInt16LE(16, 34);
header.write('data', 36);
header.writeUInt32LE(data.length, 40);

fs.mkdirSync('public', { recursive: true });
fs.writeFileSync('public/score.wav', Buffer.concat([header, data]));
console.log(`wrote public/score.wav (${LENGTH.toFixed(1)} seconds)`);
