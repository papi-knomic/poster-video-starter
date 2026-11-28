// The film: one full-screen panel per entry in film.json, each starting on a bar of the music.
//
// film.json covers the common panels (title, words, list, number, end). For a panel that
// needs its own picture, add a kind to PanelSpec and a component here; keep the timing in beats.
import React from 'react';
import { AbsoluteFill, Audio, Img, staticFile } from 'remotion';
import film from '../film.json';
import { BAR, Big, Column, fit, go, isDark, mix, Note, Panel, Pill, Pop, useScale } from './kit';

type PanelSpec =
    | { kind: 'title'; bars: number; headline: string; background?: string }
    | { kind: 'words'; bars: number; headline: string; note?: string; tag?: string; background?: string }
    | { kind: 'list'; bars: number; headline: string; items: string[]; note?: string; background?: string }
    | { kind: 'number'; bars: number; headline: string; value: number; label: string; note?: string; background?: string }
    | { kind: 'end'; bars: number; lines: string[]; button?: string; note?: string; background?: string };

const brand = film.brand;
const { ink, cream, accent } = brand.colours;
const panels = film.panels as PanelSpec[];

// Where each panel starts, in bars.
const starts = panels.map((_, index) => panels.slice(0, index).reduce((total, panel) => total + panel.bars, 0));
export const TOTAL_FRAMES = Math.round(panels.reduce((total, panel) => total + panel.bars, 0) * BAR);

/** The first and last panels are dark; the ones between take the brand's panel colours in turn. */
function backgroundOf(panel: PanelSpec, index: number) {
    if (panel.background) {
        return panel.background;
    }
    if (index === 0 || index === panels.length - 1) {
        return ink;
    }
    return brand.colours.panels[(index - 1) % brand.colours.panels.length];
}

/** The logo file from public/ if there is one, otherwise the first letter of the name on a tile. */
function Logo({ size }: { size: number }) {
    if (brand.logo) {
        return <Img src={staticFile(brand.logo)} style={{ width: size, height: size, objectFit: 'contain' }} />;
    }
    return (
        <div style={{ width: size, height: size, borderRadius: size * 0.26, background: accent, color: ink, fontSize: size * 0.62, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            {brand.name.slice(0, 1)}
        </div>
    );
}

function Content({ panel, beat, text, soft }: { panel: PanelSpec; beat: number; text: string; soft: string }) {
    const { k, vertical } = useScale();
    // The vertical video has room for one more line of type than the square one.
    const lines = vertical ? 4 : 3;

    if (panel.kind === 'title') {
        const spin = go(beat, 0, 1.2);
        return (
            <Column gap={40 * k}>
                <div style={{ transform: `scale(${mix(0.2, 1, spin)}) rotate(${(1 - spin) * -90}deg)` }}>
                    <Logo size={260 * k} />
                </div>
                <Big text={panel.headline} beat={beat} at={1} size={fit(panel.headline, 170 * k, lines)} colour={text} />
            </Column>
        );
    }

    if (panel.kind === 'words') {
        return (
            <Column gap={50 * k}>
                <div style={{ position: 'relative' }}>
                    <Big text={panel.headline} beat={beat} size={fit(panel.headline, 230 * k, lines)} colour={text} />
                    {panel.tag && (
                        <Pop beat={beat} at={1.5} style={{ position: 'absolute', right: -10 * k, top: -70 * k }}>
                            <div style={{ transform: 'rotate(8deg)' }}>
                                <Pill text={panel.tag} background={text} colour={soft} shadow="transparent" size={40} />
                            </div>
                        </Pop>
                    )}
                </div>
                {panel.note && <Note text={panel.note} beat={beat} at={2.2} colour={text} />}
            </Column>
        );
    }

    if (panel.kind === 'list') {
        return (
            <Column gap={56 * k}>
                <Big text={panel.headline} beat={beat} size={fit(panel.headline, 170 * k, lines - 1)} colour={text} gap={0.4} />
                <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 26 * k }}>
                    {panel.items.map((item, index) => (
                        // tools/score.mjs plays a note as each item appears: keep these timings the same there.
                        <Pop key={item} beat={beat} at={1.5 + index * 0.5}>
                            <Pill text={item} background="#FFFFFF" colour={ink} shadow={ink} size={64} />
                        </Pop>
                    ))}
                </div>
                {panel.note && <Note text={panel.note} beat={beat} at={2 + panel.items.length * 0.5} colour={text} />}
            </Column>
        );
    }

    if (panel.kind === 'number') {
        const counted = Math.round(panel.value * go(beat, 0.8, 2, x => 1 - (1 - x) ** 3));
        return (
            <Column gap={44 * k}>
                <Big text={panel.headline} beat={beat} size={fit(panel.headline, 180 * k, lines - 1)} colour={text} />
                <div style={{ fontSize: fit(panel.value.toLocaleString('en-GB'), 320 * k, 1), fontWeight: 700, lineHeight: 0.9, letterSpacing: '-0.05em', color: isDark(soft) ? accent : text }}>{counted.toLocaleString('en-GB')}</div>
                <Note text={panel.label} beat={beat} at={0.8} colour={text} />
                {panel.note && <Note text={panel.note} beat={beat} at={2.6} colour={text} />}
            </Column>
        );
    }

    const logo = go(beat, 0, 1);
    return (
        <Column gap={40 * k}>
            <div style={{ transform: `scale(${mix(0.4, 1, logo)}) rotate(${(1 - logo) * -20}deg)` }}>
                <Logo size={220 * k} />
            </div>
            {panel.lines.map((line, index) => (
                <Big key={line} text={line} beat={beat} at={0.5 + index} size={fit(line, 180 * k, 2)} colour={index === panel.lines.length - 1 ? accent : text} />
            ))}
            {panel.button && (
                <Pop beat={beat} at={1 + panel.lines.length}>
                    <Pill text={panel.button} background={accent} colour={ink} shadow={text} size={62} />
                </Pop>
            )}
            {panel.note && <Note text={panel.note} beat={beat} at={1.6 + panel.lines.length} colour={text} />}
        </Column>
    );
}

export const Film: React.FC = () => (
    <AbsoluteFill style={{ background: ink }}>
        {panels.map((panel, index) => {
            const background = backgroundOf(panel, index);
            return (
                <Panel key={index} from={starts[index]} to={starts[index] + panel.bars} background={background} index={index}>
                    {beat => <Content panel={panel} beat={beat} text={isDark(background) ? cream : ink} soft={background} />}
                </Panel>
            );
        })}
        {/* The music: `npm run score` writes this file, and render.mjs runs that first. */}
        <Audio src={staticFile('score.wav')} />
    </AbsoluteFill>
);
