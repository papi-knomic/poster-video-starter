// Registers the film in the two shapes social apps want: vertical (9:16) and square (1:1).
import React from 'react';
import { Composition, registerRoot } from 'remotion';
import { Film, TOTAL_FRAMES } from './Film';
import { FPS } from './kit';

const Root: React.FC = () => (
    <>
        <Composition id="Vertical" component={Film} durationInFrames={TOTAL_FRAMES} fps={FPS} width={1080} height={1920} />
        <Composition id="Square" component={Film} durationInFrames={TOTAL_FRAMES} fps={FPS} width={1080} height={1080} />
    </>
);

registerRoot(Root);
