import { useEffect, useRef, useState } from 'react';

/*
 * An ASCII equalizer: a row of bars built from block characters that bounce
 * like a spectrum visualizer.
 *
 * Each bar is ROWS characters tall and each character has four fill levels
 * (▂ ▄ ▆ █), so a bar has ROWS * 4 steps of height. Bars chase random
 * targets with a little smoothing, and lower bars (bass, on the left) run
 * taller, so it reads as music rather than noise.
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
    const [text, setText] = useState(() => render(REST));

    useEffect(() => {
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

        const heights = REST.map(Number);
        const targets = REST.map(Number);
        let timer = null;
        let visible = false;

        const tick = () => {
            for (let b = 0; b < BARS; b++) {
                // Bass bars (left) reach higher than treble bars (right).
                const ceiling = STEPS - Math.round((b / (BARS - 1)) * 4);
                if (Math.random() < 0.35 || heights[b] === targets[b]) {
                    targets[b] = 1 + Math.floor(Math.random() * ceiling);
                }
                // Rise fast, fall slowly, like a real meter.
                const diff = targets[b] - heights[b];
                heights[b] += diff > 0 ? Math.ceil(diff * 0.7) : Math.floor(diff * 0.35);
            }
            setText(render(heights));
        };

        const start = () => {
            if (timer || !visible || document.hidden) return;
            timer = setInterval(tick, FRAME_MS);
        };
        const stop = () => {
            clearInterval(timer);
            timer = null;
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
    }, []);

    return (
        <pre ref={ref} className={`smark-art ascii-eq ${className}`} aria-hidden="true">
            {text}
        </pre>
    );
}

export default AsciiEqualizer;
