import { useEffect, useRef, useState } from 'react';
import { useNowPlaying } from '../../useNowPlaying';

/*
 * An ASCII equalizer: a row of bars built from block characters that bounce
 * like a spectrum visualizer.
 *
 * Each bar is ROWS characters tall and each character has four fill levels
 * (▂ ▄ ▆ █), so a bar has ROWS * 4 steps of height. Bars chase random
 * targets with a little smoothing, and lower bars (bass, on the left) run
 * taller, so it reads as music rather than noise.
 *
 * It follows what is actually playing, because it sits directly above the
 * card that says so: while a track is live the bars bounce, and when the
 * music stops they fall to a flat line and the animation stops with them.
 * The heights are not the real spectrum — Spotify does not give one out — but
 * whether anything is playing at all is real, which is the part a visitor can
 * check against the card underneath.
 *
 * Runs only while visible and the tab is open; reduced motion gets a still
 * frame.
 */
const BARS = 9;
const ROWS = 3;
const LEVELS = [' ', '▂', '▄', '▆', '█'];
const STEPS = ROWS * 4;
const FRAME_MS = 110;

// A fixed resting shape, used for the first paint and for reduced motion.
const REST = [5, 8, 11, 7, 9, 6, 8, 4, 6];

// Where the bars come to rest with nothing playing: one row of ▂, a needle
// sitting at zero rather than an empty gap where the art was.
const FLOOR = REST.map(() => 1);

function render(heights) {
    const lines = [];
    for (let row = ROWS - 1; row >= 0; row--) {
        let line = '';
        for (let b = 0; b < heights.length; b++) {
            const fill = Math.max(0, Math.min(4, heights[b] - row * 4));
            line += LEVELS[fill] + (b < heights.length - 1 ? ' ' : '');
        }
        lines.push(line);
    }
    return lines.join('\n');
}

function AsciiEqualizer({ className = '' }) {
    const ref = useRef(null);
    const { track } = useNowPlaying();
    const playing = Boolean(track);

    // Bar state outlives the effect, which restarts whenever playback flips,
    // so the bars carry on from where they are instead of snapping back to
    // the resting shape every time a poll changes the answer.
    const heightsRef = useRef(REST.map(Number));
    const targetsRef = useRef(REST.map(Number));
    const [text, setText] = useState(() => render(REST));

    useEffect(() => {
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            setText(render(playing ? REST : FLOOR));
            return;
        }

        const heights = heightsRef.current;
        const targets = targetsRef.current;
        let timer = null;
        let visible = false;

        const stop = () => {
            clearInterval(timer);
            timer = null;
        };

        const tick = () => {
            let moving = false;
            for (let b = 0; b < BARS; b++) {
                if (playing) {
                    // Bass bars (left) reach higher than treble bars (right).
                    const ceiling = STEPS - Math.round((b / (BARS - 1)) * 4);
                    if (Math.random() < 0.35 || heights[b] === targets[b]) {
                        targets[b] = 1 + Math.floor(Math.random() * ceiling);
                    }
                } else {
                    targets[b] = FLOOR[b];
                }
                // Rise fast, fall slowly, like a real meter.
                const diff = targets[b] - heights[b];
                heights[b] += diff > 0 ? Math.ceil(diff * 0.7) : Math.floor(diff * 0.35);
                if (heights[b] !== targets[b]) moving = true;
            }
            setText(render(heights));
            // Nothing playing and the bars have landed: there is no next
            // frame to draw, so don't keep waking up every FRAME_MS to
            // redraw the same flat line.
            if (!playing && !moving) stop();
        };

        const start = () => {
            if (timer || !visible || document.hidden) return;
            timer = setInterval(tick, FRAME_MS);
        };

        const io = new IntersectionObserver(([entry]) => {
            visible = entry.isIntersecting;
            if (visible) start(); else stop();
        });
        io.observe(ref.current);
        const onVisibility = () => (document.hidden ? stop() : start());
        document.addEventListener('visibilitychange', onVisibility);

        return () => {
            stop();
            io.disconnect();
            document.removeEventListener('visibilitychange', onVisibility);
        };
    }, [playing]);

    return (
        <pre
            ref={ref}
            className={`smark-art ascii-eq ${playing ? '' : 'ascii-eq--idle'} ${className}`}
            aria-hidden="true"
        >
            {text}
        </pre>
    );
}

export default AsciiEqualizer;
