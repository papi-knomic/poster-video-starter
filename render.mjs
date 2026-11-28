// Renders the film described in film.json.
//   node render.mjs stills   -> one half-size frame per panel in out/stills, for checking the layout
//   node render.mjs video    -> out/<name>-vertical.mp4 and out/<name>-square.mp4, with music
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { bundle } from '@remotion/bundler';
import { getCompositions, renderMedia, renderStill } from '@remotion/renderer';

const BAR = 64; // frames, as in src/kit.tsx
const mode = process.argv[2] || 'stills';
const film = JSON.parse(fs.readFileSync('film.json', 'utf8'));
const name = film.brand.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');

// The music follows the panels in film.json, so write it afresh before every render.
execFileSync(process.execPath, ['tools/score.mjs'], { stdio: 'inherit' });

console.log('Bundling');
const serveUrl = await bundle({ entryPoint: path.resolve('src/index.tsx') });
const compositions = await getCompositions(serveUrl);

for (const composition of compositions) {
    const format = composition.id.toLowerCase();

    if (mode === 'stills') {
        fs.mkdirSync('out/stills', { recursive: true });
        let bar = 0;
        for (const [index, panel] of film.panels.entries()) {
            // Near the end of the panel, when everything on it has arrived.
            const frame = Math.min(composition.durationInFrames - 1, Math.round((bar + panel.bars) * BAR) - 6);
            const output = path.join('out', 'stills', `${format}-${String(index + 1).padStart(2, '0')}-${panel.kind}.png`);
            await renderStill({ serveUrl, composition, frame, output, scale: 0.5 });
            console.log('wrote', output);
            bar += panel.bars;
        }
        continue;
    }

    fs.mkdirSync('out', { recursive: true });
    const output = path.join('out', `${name}-${format}.mp4`);
    let last = -1;
    await renderMedia({
        serveUrl,
        composition,
        codec: 'h264',
        // A fixed high bitrate: flat colour compresses to almost nothing otherwise, and
        // social apps re-compressing a lean file smear the edges of the type.
        videoBitrate: '12M',
        audioBitrate: '192k',
        pixelFormat: 'yuv420p',
        outputLocation: output,
        onProgress: ({ progress }) => {
            const percent = Math.floor(progress * 10) * 10;
            if (percent !== last) {
                last = percent;
                console.log(`${format} ${percent}%`);
            }
        }
    });
    console.log('wrote', output);
}
