import { createContext, useContext, useEffect, useRef } from 'react';

/*
 * A drawing printed as a halftone, in the same screen as the record player at
 * the top of the music page (HalftoneImage).
 *
 *   <HalftoneCanvas paint={(ctx, w, h) => { ... }} cell={4} />
 *
 * `paint` draws a plain picture in black ink on a transparent canvas, in CSS
 * pixels: opaque black is solid ink, translucent black is a lighter tone. The
 * picture is averaged over a square grid and each cell becomes one dot whose
 * area follows its tone, in the theme's art colour. A new `paint` repaints, so
 * animated pieces just pass a new function each frame.
 *
 * Inside a <Divider> the dots grow in with a sweep from left to right, timed
 * to the pen lines either side (see HalftoneReveal). Anywhere else, and with reduced motion, they are simply
 * there.
 */

/**
 * Whether the enclosing mark has drawn in; null outside one, which means
 * "already shown". Provided by Divider (Scribble.jsx).
 */
export const HalftoneReveal = createContext(null);

const REVEAL_DELAY_MS = 350;    // the left rule is about halfway in by then
const REVEAL_MS = 750;
const SWEEP_EDGE = 0.35;        // width of the growing front, as a share of the piece

const smooth = t => t * t * (3 - 2 * t);

export const artColor = () =>
    getComputedStyle(document.documentElement).getPropertyValue('--color-art').trim() || '#000';

function HalftoneCanvas({
    paint, cell = 4, dot = 0.62, gamma = 1, className = '', style, label,
    revealDelay = REVEAL_DELAY_MS, revealDuration = REVEAL_MS,
}) {
    const canvasRef = useRef(null);
    const paintRef = useRef(paint);
    const drawRef = useRef(() => {});
    const revealed = useContext(HalftoneReveal);
    const progressRef = useRef(revealed === null ? 1 : 0);

    // One draw function for the life of the canvas; it reads the latest paint
    // and reveal progress from refs.
    useEffect(() => {
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        const source = document.createElement('canvas').getContext('2d', { willReadFrequently: true });

        const draw = () => {
            const w = canvas.clientWidth;
            const h = canvas.clientHeight;
            if (!w || !h) return;

            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            if (canvas.width !== Math.round(w * dpr)) canvas.width = Math.round(w * dpr);
            if (canvas.height !== Math.round(h * dpr)) canvas.height = Math.round(h * dpr);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            ctx.clearRect(0, 0, w, h);

            const progress = progressRef.current;
            if (progress <= 0) return;

            // The picture, at one sample per CSS pixel.
            const sw = Math.ceil(w);
            const sh = Math.ceil(h);
            if (source.canvas.width !== sw) source.canvas.width = sw;
            if (source.canvas.height !== sh) source.canvas.height = sh;
            source.setTransform(1, 0, 0, 1, 0, 0);
            source.clearRect(0, 0, sw, sh);
            source.fillStyle = source.strokeStyle = '#000';
            paintRef.current(source, w, h);
            const px = source.getImageData(0, 0, sw, sh).data;

            // Average each cell by hand: a downscaling drawImage only samples
            // a few pixels per cell and loses thin strokes.
            const cols = Math.max(1, Math.floor(w / cell));
            const rows = Math.max(1, Math.floor(h / cell));
            const ox = (w - cols * cell) / 2;
            const oy = (h - rows * cell) / 2;
            const maxR = cell * dot;

            ctx.fillStyle = artColor();
            ctx.beginPath();
            for (let r = 0; r < rows; r++) {
                for (let c = 0; c < cols; c++) {
                    const x0 = Math.floor(ox + c * cell);
                    const y0 = Math.floor(oy + r * cell);
                    let ink = 0;
                    let n = 0;
                    for (let y = y0; y < Math.min(sh, y0 + cell); y++) {
                        for (let x = x0; x < Math.min(sw, x0 + cell); x++) {
                            const i = (y * sw + x) * 4;
                            const lum = (0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2]) / 255;
                            ink += (1 - lum) * (px[i + 3] / 255);
                            n++;
                        }
                    }
                    if (!n || ink <= 0) continue;
                    const tone = Math.pow(ink / n, gamma);

                    // The reveal: a soft front sweeping left to right, each dot
                    // growing from nothing as it passes.
                    const u = (c + 0.5) / cols;
                    const grow = smooth(Math.min(1, Math.max(0, (progress * (1 + SWEEP_EDGE) - u) / SWEEP_EDGE)));

                    // Area, not radius, follows the tone, so tones read evenly.
                    const rad = maxR * Math.sqrt(tone) * grow;
                    if (rad < 0.3) continue;
                    const cx = ox + (c + 0.5) * cell;
                    const cy = oy + (r + 0.5) * cell;
                    ctx.moveTo(cx + rad, cy);
                    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
                }
            }
            ctx.fill();
        };
        drawRef.current = draw;
        draw();

        const ro = new ResizeObserver(draw);
        ro.observe(canvas);
        // Themes switch by class on <html>; the art colour comes with them.
        const mo = new MutationObserver(draw);
        mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

        return () => {
            ro.disconnect();
            mo.disconnect();
            drawRef.current = () => {};
        };
    }, [cell, dot, gamma]);

    useEffect(() => {
        paintRef.current = paint;
        drawRef.current();
    }, [paint]);

    // Grow in once the divider around this piece has drawn in.
    useEffect(() => {
        if (revealed !== true || progressRef.current >= 1) return;
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            progressRef.current = 1;
            drawRef.current();
            return;
        }
        let raf = 0;
        const start = performance.now() + revealDelay;
        const step = now => {
            progressRef.current = Math.min(1, Math.max(0, (now - start) / revealDuration));
            drawRef.current();
            if (progressRef.current < 1) raf = requestAnimationFrame(step);
        };
        raf = requestAnimationFrame(step);
        return () => cancelAnimationFrame(raf);
    }, [revealed, revealDelay, revealDuration]);

    return (
        <canvas
            ref={canvasRef}
            className={`halftone-canvas ${className}`}
            style={style}
            {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
        />
    );
}

export default HalftoneCanvas;
