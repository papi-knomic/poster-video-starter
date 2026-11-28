// The poster kit: timing on the beat, type that slams in, and full-screen colour panels.
//
// The music runs at 112.5 BPM and the video at 30 frames a second, so a beat is exactly
// 16 frames and a bar is 64. Every panel starts on a bar. tools/score.mjs uses the same numbers.
import React from 'react';
import { loadFont } from '@remotion/google-fonts/SpaceGrotesk';
import { AbsoluteFill, Easing, useCurrentFrame, useVideoConfig } from 'remotion';

export const FPS = 30;
export const BEAT = 16; // frames
export const BAR = BEAT * 4;

// To change the typeface, import another family from @remotion/google-fonts here.
export const font = loadFont('normal', { weights: ['500', '600', '700'], subsets: ['latin'] }).fontFamily;

export const out = Easing.bezier(0.16, 1, 0.3, 1);
const overshoot = Easing.bezier(0.34, 1.56, 0.64, 1);
export const clamp = (value: number) => Math.min(1, Math.max(0, value));
export const mix = (from: number, to: number, amount: number) => from + (to - from) * amount;

/** Progress 0 to 1 of something that starts `at` beats into the panel and lasts `length` beats. */
export function go(beat: number, at: number, length = 0.6, easing: (x: number) => number = out) {
    return easing(clamp((beat - at) / length));
}

/** `k` scales every size: 1 on the vertical video, smaller on the square one. */
export function useScale() {
    const { height } = useVideoConfig();
    const vertical = height > 1500;
    return { vertical, k: vertical ? 1 : 0.74 };
}

/** True when a background is dark enough to need light text. */
export function isDark(hex: string) {
    const value = parseInt(hex.replace('#', ''), 16);
    const red = (value >> 16) & 255;
    const green = (value >> 8) & 255;
    const blue = value & 255;
    return red * 0.299 + green * 0.587 + blue * 0.114 < 150;
}

const WIDTH = 940; // the widest a line of type may be, in pixels
const CHARACTER = 0.56; // average width of a bold character, as a share of the font size

/**
 * The largest font size, up to `base`, at which `text` fits: no single word wider than the
 * column, and no more than `maxLines` lines. Pass `base` already scaled by `k`. Sizes are estimates, so still check the stills.
 */
export function fit(text: string, base: number, maxLines = 3) {
    const words = text.split(' ');
    const longest = Math.max(...words.map(word => word.length));
    let size = base;
    while (size > 40) {
        const perLine = Math.floor(WIDTH / (size * CHARACTER));
        let lines = 1;
        let used = 0;
        for (const word of words) {
            const needed = used ? used + 1 + word.length : word.length;
            if (needed > perLine && used) {
                lines += 1;
                used = word.length;
            } else {
                used = needed;
            }
        }
        if (longest <= perLine && lines <= maxLines) {
            break;
        }
        size *= 0.96;
    }
    return Math.round(size);
}

/** A headline whose words slam in one after another, `gap` beats apart. */
export function Big({ text, beat, at = 0, size, colour, gap = 0.5 }: { text: string; beat: number; at?: number; size: number; colour: string; gap?: number }) {
    return (
        <div
            style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'center',
                gap: `0 ${size * 0.24}px`,
                fontFamily: font,
                fontWeight: 700,
                fontSize: size,
                lineHeight: 0.98,
                letterSpacing: '-0.05em',
                color: colour
            }}
        >
            {text.split(' ').map((word, index) => {
                const amount = go(beat, at + index * gap, 0.45);
                return (
                    <span
                        key={index}
                        style={{
                            display: 'inline-block',
                            opacity: amount > 0 ? 1 : 0,
                            transform: `scale(${mix(1.5, 1, amount)}) rotate(${(1 - amount) * (index % 2 ? 4 : -4)}deg)`,
                            transformOrigin: '50% 60%'
                        }}
                    >
                        {word}
                    </span>
                );
            })}
        </div>
    );
}

/** Something that pops in with a small overshoot. */
export function Pop({ beat, at, children, style }: { beat: number; at: number; children: React.ReactNode; style?: React.CSSProperties }) {
    const raw = clamp((beat - at) / 0.5);
    return <div style={{ opacity: raw > 0 ? 1 : 0, transform: `scale(${mix(0.3, 1, overshoot(raw))})`, ...style }}>{children}</div>;
}

/** A line of smaller type that fades in. */
export function Note({ text, beat, at, colour }: { text: string; beat: number; at: number; colour: string }) {
    const { k } = useScale();
    return <div style={{ fontSize: 54 * k, fontWeight: 600, color: colour, textAlign: 'center', opacity: go(beat, at, 0.6) }}>{text}</div>;
}

/** A rounded label with a hard offset shadow. */
export function Pill({ text, background, colour, shadow, size = 54 }: { text: string; background: string; colour: string; shadow: string; size?: number }) {
    const { k } = useScale();
    return (
        <div
            style={{
                padding: `${size * 0.42 * k}px ${size * 0.8 * k}px`,
                borderRadius: 999,
                background,
                color: colour,
                fontSize: size * k,
                fontWeight: 700,
                letterSpacing: '-0.02em',
                whiteSpace: 'nowrap',
                boxShadow: `${8 * k}px ${8 * k}px 0 ${shadow}`
            }}
        >
            {text}
        </div>
    );
}

/** The centred column every panel lays its content out in. */
export function Column({ children, gap }: { children: React.ReactNode; gap: number }) {
    const { vertical } = useScale();
    // The vertical video sits a little high, clear of the captions and buttons apps draw at the bottom.
    return <div style={{ width: 960, display: 'flex', flexDirection: 'column', alignItems: 'center', gap, paddingBottom: vertical ? 140 : 0 }}>{children}</div>;
}

/**
 * One full-screen panel, shown from bar `from` to bar `to`. It wipes in over the panel
 * before it, from a different side each time. `children` gets the beat within the panel.
 */
export function Panel({ from, to, background, index, children }: { from: number; to: number; background: string; index: number; children: (beat: number) => React.ReactNode }) {
    const frame = useCurrentFrame();
    const start = from * BAR;
    const end = to * BAR;
    if (frame < start || frame >= end + 8) {
        return null;
    }
    const enter = from === 0 ? 1 : out(clamp((frame - start) / 7));
    const moved = Math.round((1 - enter) * 100);
    const offset = [`translateY(${moved}%)`, `translateX(${moved}%)`, `translateY(-${moved}%)`, `translateX(-${moved}%)`][index % 4];
    return (
        <AbsoluteFill style={{ background, transform: offset, overflow: 'hidden', fontFamily: font }}>
            <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center' }}>{children((frame - start) / BEAT)}</AbsoluteFill>
        </AbsoluteFill>
    );
}
