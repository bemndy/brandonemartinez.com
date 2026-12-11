import { useEffect, useRef, useState } from 'react';
import { whenRevealed } from '../Preloader/Preloader';
import HalftoneCanvas, { HalftoneReveal } from '../HalftoneCanvas/HalftoneCanvas';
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
    // A box drawn quickly, twice: the second pass never lands on the first,
    // and both overshoot their corners.
    box: {
        viewBox: '0 0 200 60',
        paths: [
            'M10 8 C 70 5, 140 7, 196 6 C 197 22, 195 38, 194 54 C 130 56, 66 54, 4 55 C 6 40, 5 22, 8 3',
            'M2 12 C 64 10, 136 13, 198 10 C 192 26, 196 40, 191 58 C 126 52, 70 57, 9 51 C 10 38, 8 24, 12 9',
        ],
    },
    // A pen asterisk: three strokes through roughly the same middle.
    asterisk: {
        viewBox: '0 0 40 40',
        paths: [
            'M20 3 C 21 14, 19 26, 20 37',
            'M5 11 C 15 16, 25 23, 35 29',
            'M35 10 C 25 16, 14 23, 5 30',
        ],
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
 * a small pen loop, or whatever is passed as children (the halftone pieces on
 * the music page). Halftone children grow in once the rules start drawing, so
 * the piece and its lines arrive together (HalftoneReveal). Children stay
 * interactive, so only the loop is hidden from screen readers.
 */
export function Divider({ at = 0.5, className = '', children }) {
    const [ref, drawn] = useDrawOnView();
    return (
        <div ref={ref} className={`scribble-divider ${children ? 'has-piece' : ''} ${className}`}>
            <span className="scribble-divider-rule" style={{ flexGrow: at }} aria-hidden="true">
                <MarkSvg kind="ruleLeft" stretch drawn={drawn} />
            </span>
            {children
                ? (
                    <span className="scribble-divider-piece">
                        <HalftoneReveal.Provider value={drawn}>{children}</HalftoneReveal.Provider>
                    </span>
                )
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
/* Earbuds, printed as a halftone.                                      */
/* ------------------------------------------------------------------ */

// The drawing, in a 160 x 120 box: two stemmed earbuds leaning toward each
// other, each drawn upright around its own origin (the middle of the head)
// and then placed and tilted. Outlines print as a row of mid-size dots; the
// fills are the shading under them.
const BUDS_W = 160;
const BUDS_H = 120;
const BUDS = [
    { x: 50, y: 32, tilt: 0.42, flip: false },
    { x: 110, y: 32, tilt: -0.42, flip: true },
];
const BUD_HEAD_R = 21;
const BUD_STEM = { x: -6, y: 6, w: 15, h: 72, r: 7.5 };

const paintEarbuds = (ctx, w, h) => {
    const s = Math.min(w / BUDS_W, h / BUDS_H);
    ctx.translate((w - BUDS_W * s) / 2, (h - BUDS_H * s) / 2);
    ctx.scale(s, s);
    const ink = a => `rgba(0,0,0,${a})`;
    ctx.lineWidth = 2.6;
    ctx.lineCap = ctx.lineJoin = 'round';

    for (const { x, y, tilt, flip } of BUDS) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(tilt);
        // Mirror the right bud so its stem and speaker face the other way.
        if (flip) ctx.scale(-1, 1);

        const head = new Path2D();
        head.arc(0, 0, BUD_HEAD_R, 0, Math.PI * 2);
        const stem = new Path2D();
        stem.roundRect(BUD_STEM.x, BUD_STEM.y, BUD_STEM.w, BUD_STEM.h, BUD_STEM.r);

        // Shell: lit from above, a little darker toward the bottom.
        const shade = ctx.createLinearGradient(0, -BUD_HEAD_R, 0, BUD_STEM.y + BUD_STEM.h);
        shade.addColorStop(0, ink(0.08));
        shade.addColorStop(1, ink(0.3));
        ctx.strokeStyle = ink(0.85);
        ctx.fillStyle = shade;
        ctx.fill(stem);
        ctx.stroke(stem);
        // The head sits over the top of the stem: knock out what's under it
        // first so the stem's outline doesn't show through.
        ctx.fillStyle = '#fff';
        ctx.fill(head);
        ctx.fillStyle = shade;
        ctx.fill(head);

        // Speaker mesh, facing inward, and the mic tip at the stem's end.
        ctx.fillStyle = ink(0.6);
        ctx.beginPath();
        ctx.ellipse(-11, -4, 4.5, 6.5, 0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.roundRect(BUD_STEM.x, BUD_STEM.y + BUD_STEM.h - 9, BUD_STEM.w, 9, [0, 0, BUD_STEM.r, BUD_STEM.r]);
        ctx.fill();

        ctx.stroke(head);
        ctx.restore();
    }
};

export function EarbudsDoodle({ className = '' }) {
    return (
        <span className={`earbuds-doodle ${className}`}>
            <HalftoneCanvas paint={paintEarbuds} cell={2.5} />
        </span>
    );
}
