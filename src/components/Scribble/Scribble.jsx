import { useEffect, useRef, useState } from 'react';
import { whenRevealed } from '../Preloader/Preloader';
import './Scribble.css';

/*
 * Hand-drawn marks: pen strokes that draw themselves in when they scroll into
 * view, in the theme's art colour.
 *
 *   <Scribble kind="arrow" />                  a standalone mark
 *   <Marked kind="circle">notre dame</Marked>  a mark drawn around/under text
 *
 * Paths are hand-authored with deliberate wobble and overshoot. Wrapping marks
 * stretch to their text (preserveAspectRatio="none"); their viewBoxes are
 * roughly the shape of what they wrap so the pen width barely distorts.
 * (No non-scaling-stroke: Chrome then measures pathLength dashes in screen
 * space and the draw-in leaves gaps.)
 */
const MARKS = {
    underline: {
        viewBox: '0 0 200 20',
        paths: [
            'M3 13 C 40 8, 90 6, 140 9 S 188 12, 197 6',
            'M24 17 C 70 13, 128 14, 176 12',
        ],
    },
    circle: {
        viewBox: '0 0 200 80',
        paths: [
            'M112 7 C 52 2, 6 18, 8 43 C 10 70, 72 79, 122 74 C 176 69, 197 50, 192 29 C 187 9, 136 1, 74 10',
        ],
    },
    arrow: {
        viewBox: '0 0 60 90',
        paths: [
            'M33 4 C 10 18, 50 34, 27 54 C 19 61, 25 72, 30 84',
            'M19 72 L 30 85 L 41 71',
        ],
    },
    sparkle: {
        viewBox: '0 0 40 40',
        paths: [
            'M20 3 C 21 14, 26 19, 37 20 C 26 21, 21 26, 20 37 C 19 26, 14 21, 3 20 C 14 19, 19 14, 20 3',
        ],
    },
    // Divider parts: a long wobbly rule (stretched) and a pen loop (fixed
    // aspect) that sits somewhere along it.
    ruleLeft: {
        viewBox: '0 0 300 16',
        paths: ['M2 9 C 60 7, 120 10, 180 8 S 260 9, 298 8'],
    },
    ruleRight: {
        viewBox: '0 0 300 16',
        paths: ['M2 8 C 50 10, 110 7, 170 9 S 250 7, 298 9'],
    },
    loop: {
        viewBox: '0 0 40 24',
        paths: ['M0 12 C 8 12, 14 11, 20 6 C 26 1, 33 6, 29 13 C 25 20, 14 19, 15 12 C 16 7, 28 10, 40 12'],
    },
    strike: {
        viewBox: '0 0 200 20',
        paths: ['M2 12 C 50 8, 120 13, 198 7'],
    },
};

function useDrawOnView() {
    const ref = useRef(null);
    const [drawn, setDrawn] = useState(false);
    useEffect(() => {
        const el = ref.current;
        if (!el) return;
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            setDrawn(true);
            return;
        }
        // Don't start until the loading overlay is lifting, or the marks in
        // the first screen finish drawing before anyone can see them.
        let io;
        const stopWaiting = whenRevealed(() => {
            io = new IntersectionObserver(([entry]) => {
                if (entry.isIntersecting) {
                    setDrawn(true);
                    io.disconnect();
                }
            }, { threshold: 0.6 });
            io.observe(el);
        });
        return () => { stopWaiting(); io?.disconnect(); };
    }, []);
    return [ref, drawn];
}

function MarkSvg({ kind, stretch, delay = 0, drawn, className = '' }) {
    const mark = MARKS[kind];
    return (
        <svg
            className={`scribble scribble--${kind} ${drawn ? 'is-drawn' : ''} ${className}`}
            viewBox={mark.viewBox}
            preserveAspectRatio={stretch ? 'none' : 'xMidYMid meet'}
            aria-hidden="true"
            focusable="false"
        >
            {mark.paths.map((d, i) => (
                <path
                    key={i}
                    d={d}
                    pathLength="1"
                    style={{ transitionDelay: `${delay + i * 0.35}s` }}
                />
            ))}
        </svg>
    );
}

export function Scribble({ kind, delay, className }) {
    const [ref, drawn] = useDrawOnView();
    return (
        <span ref={ref} className="scribble-wrap">
            <MarkSvg kind={kind} delay={delay} drawn={drawn} className={className} />
        </span>
    );
}

/*
 * A section divider: a hand-drawn rule with a centrepiece placed `at` a
 * fraction of the way across (0..1), drawn left to right. The centrepiece is
 * a small pen loop, or whatever is passed as children (ASCII art, the piano).
 * Children stay interactive, so only the loop is hidden from screen readers.
 */
export function Divider({ at = 0.5, className = '', children }) {
    const [ref, drawn] = useDrawOnView();
    return (
        <div ref={ref} className={`scribble-divider ${children ? 'has-piece' : ''} ${className}`}>
            <span className="scribble-divider-rule" style={{ flexGrow: at }} aria-hidden="true">
                <MarkSvg kind="ruleLeft" stretch drawn={drawn} />
            </span>
            {children
                ? <span className="scribble-divider-piece">{children}</span>
                : (
                    <span className="scribble-divider-loop" aria-hidden="true">
                        <MarkSvg kind="loop" drawn={drawn} delay={0.45} />
                    </span>
                )}
            <span className="scribble-divider-rule" style={{ flexGrow: 1 - at }} aria-hidden="true">
                <MarkSvg kind="ruleRight" stretch drawn={drawn} delay={0.8} />
            </span>
        </div>
    );
}

export function Marked({ kind = 'underline', delay, children }) {
    const [ref, drawn] = useDrawOnView();
    return (
        <span ref={ref} className={`marked marked--${kind}`}>
            {children}
            <MarkSvg kind={kind} stretch delay={delay} drawn={drawn} />
        </span>
    );
}

export default Scribble;

/* ------------------------------------------------------------------ */
/* Hand-drawn boombox with halftone shading.                           */
/* ------------------------------------------------------------------ */

// A pen circle: a little radius wobble and a short overshoot past the start,
// the way a circle drawn in one stroke actually closes.
function penCircle(cx, cy, r, seed = 1) {
    const pts = [];
    const steps = 56;
    for (let i = 0; i <= steps + 3; i++) {
        const t = (i / steps) * Math.PI * 2 - 0.4;
        const wob = 1 + 0.035 * Math.sin(i * 1.7 + seed) + 0.02 * Math.cos(i * 2.9 + seed * 2);
        pts.push([cx + Math.cos(t) * r * wob, cy + Math.sin(t) * r * wob]);
    }
    return 'M' + pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(' L');
}

// Halftone dots inside a circle. tone(d) maps 0 (centre) .. 1 (rim) to 0..1.
function halftoneDisc(cx, cy, r, tone, pitch = 4.2) {
    const dots = [];
    for (let y = cy - r; y <= cy + r; y += pitch) {
        for (let x = cx - r; x <= cx + r; x += pitch) {
            const d = Math.hypot(x - cx, y - cy) / r;
            if (d > 0.92) continue;
            const rad = (pitch * 0.5) * Math.sqrt(tone(d));
            if (rad > 0.25) dots.push([x, y, rad]);
        }
    }
    return dots;
}

// Halftone dots in a box, tone(u, v) with u, v in 0..1.
function halftoneBox(x0, y0, w, h, tone, pitch = 4) {
    const dots = [];
    for (let y = y0 + pitch / 2; y < y0 + h; y += pitch) {
        for (let x = x0 + pitch / 2; x < x0 + w; x += pitch) {
            const rad = (pitch * 0.5) * Math.sqrt(tone((x - x0) / w, (y - y0) / h));
            if (rad > 0.25) dots.push([x, y, rad]);
        }
    }
    return dots;
}

// Speaker cone: dark rim, light middle, dense dust cap.
const coneTone = d => (d < 0.22 ? 0.85 : 0.12 + 0.6 * Math.pow((d - 0.22) / 0.7, 1.4));

const BOOMBOX = (() => {
    const strokes = [
        // handle (outer, inner)
        'M66 34 C 66 14, 76 9, 110 9 C 144 9, 154 14, 154 34',
        'M78 34 C 78 21, 86 19, 110 19 C 134 19, 142 21, 142 34',
        // antenna
        'M190 33 C 196 22, 203 12, 214 3',
        // body
        'M15 35 C 70 33, 150 36, 205 34 C 211 34, 213 38, 213 44 C 214 72, 212 100, 213 116 C 213 123, 209 126, 202 126 C 140 127, 80 125, 19 126 C 12 126, 8 123, 8 116 C 7 92, 9 62, 8 42 C 8 37, 10 35, 15 35',
        // top panel rule
        'M10 52 C 70 51, 150 53, 212 51',
        // buttons
        'M24 43 L 33 43', 'M39 43 L 48 43', 'M54 43 L 63 43',
        // tuner window
        'M150 40 C 165 39, 180 41, 196 40 C 196 43, 196 45, 196 47 C 180 48, 165 46, 150 47 C 150 45, 150 42, 150 40',
        // speakers
        penCircle(52, 89, 29, 1),
        penCircle(168, 89, 29, 4),
        // cassette window + reels
        'M89 70 C 104 69, 118 71, 131 70 C 132 82, 131 95, 132 106 C 118 107, 103 105, 89 106 C 88 94, 90 82, 89 70',
        penCircle(101, 86, 5.5, 2),
        penCircle(119, 86, 5.5, 3),
        'M96 98 C 105 97, 115 99, 124 98',
    ];
    const dots = [
        ...halftoneDisc(52, 89, 29, coneTone),
        ...halftoneDisc(168, 89, 29, coneTone),
        // a light screen across the cassette window, darker at the bottom
        ...halftoneBox(91, 72, 39, 32, (u, v) => (Math.hypot(u * 39 - 10, v * 32 - 14) < 7.5 || Math.hypot(u * 39 - 28, v * 32 - 14) < 7.5) ? 0 : 0.06 + 0.22 * v, 3.4),
    ];
    return { strokes, dots };
})();

export function BoomboxDoodle({ className = '' }) {
    const [ref, drawn] = useDrawOnView();
    return (
        <span ref={ref} className={`boombox-doodle ${className}`}>
            <svg
                className={`scribble scribble--boombox ${drawn ? 'is-drawn' : ''}`}
                viewBox="0 0 220 132"
                aria-hidden="true"
                focusable="false"
            >
                <g className="boombox-dots">
                    {BOOMBOX.dots.map(([x, y, r], i) => (
                        <circle key={i} cx={x.toFixed(1)} cy={y.toFixed(1)} r={r.toFixed(2)} />
                    ))}
                </g>
                {BOOMBOX.strokes.map((d, i) => (
                    <path key={i} d={d} pathLength="1" style={{ transitionDelay: `${i * 0.07}s` }} />
                ))}
            </svg>
        </span>
    );
}
