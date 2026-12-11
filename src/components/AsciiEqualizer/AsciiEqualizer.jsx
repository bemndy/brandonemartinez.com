import { useEffect, useMemo, useRef, useState } from 'react';
import HalftoneCanvas from '../HalftoneCanvas/HalftoneCanvas';

/*
 * An equalizer printed as a halftone: a row of bars that bounce like a
 * spectrum visualizer, each one a column of dots, densest at its foot and
 * thinning toward its top.
 *
 * Bars chase random targets with a little smoothing, and lower bars (bass, on
 * the left) run taller, so it reads as music rather than noise. Heights are
 * continuous, so the top dot of a bar swells and shrinks between frames
 * rather than popping a whole row at once.
 *
 * Runs only while visible and the tab is open; reduced motion gets a still
 * frame.
 */
const BARS = 9;
const FRAME_MS = 90;
const WIDTH = 176;
const HEIGHT = 60;
const CELL = 4;

// A fixed resting shape (0..1), used for the first paint and reduced motion.
const REST = [0.42, 0.66, 0.92, 0.58, 0.75, 0.5, 0.66, 0.33, 0.5];

const paintBars = heights => (ctx, w, h) => {
    const slot = w / BARS;
    const bar = slot * 0.7;

    for (let b = 0; b < BARS; b++) {
        const top = h * (1 - heights[b]);
        const x = b * slot + (slot - bar) / 2;
        const g = ctx.createLinearGradient(0, h, 0, top);
        g.addColorStop(0, 'rgba(0,0,0,1)');
        g.addColorStop(1, 'rgba(0,0,0,0.45)');
        ctx.fillStyle = g;
        ctx.fillRect(x, top, bar, h - top);
    }
};

function AsciiEqualizer({ className = '' }) {
    const ref = useRef(null);
    const [heights, setHeights] = useState(REST);

    useEffect(() => {
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

        const current = [...REST];
        const targets = [...REST];
        let timer = null;
        let visible = false;

        const tick = () => {
            for (let b = 0; b < BARS; b++) {
                // Bass bars (left) reach higher than treble bars (right).
                const ceiling = 1 - (b / (BARS - 1)) * 0.3;
                if (Math.random() < 0.35 || Math.abs(current[b] - targets[b]) < 0.02) {
                    targets[b] = 0.08 + Math.random() * (ceiling - 0.08);
                }
                // Rise fast, fall slowly, like a real meter.
                const diff = targets[b] - current[b];
                current[b] += diff * (diff > 0 ? 0.7 : 0.3);
            }
            setHeights([...current]);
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

    const paint = useMemo(() => paintBars(heights), [heights]);

    return (
        <span ref={ref} className={`halftone-eq ${className}`}>
            <HalftoneCanvas paint={paint} cell={CELL} style={{ width: WIDTH, height: HEIGHT }} />
        </span>
    );
}

export default AsciiEqualizer;
