import { useEffect, useRef } from 'react';

/*
 * Renders an image as a halftone in one of the theme's colours.
 *
 * The image is sampled on a square grid; each cell becomes one dot whose
 * area follows the cell's ink coverage (and its alpha, so transparent areas
 * stay empty). The result is a single-colour print of the photo that
 * recolours itself whenever the theme changes.
 *
 * Sized by CSS like an <img>; the canvas backing store is scaled by
 * devicePixelRatio so the dots stay crisp.
 *
 *   tone      theme custom property the dots are drawn in
 *   cell      grid pitch in css px — small boxes need a finer grid to read
 *   over      theme custom property of the surface behind the dots. Given
 *             one, the print flips polarity when the dots are lighter than
 *             their backdrop, so the picture reads as a positive on every
 *             theme rather than as its own negative on the dark ones.
 *   onUnavailable  called when the pixels can't be read (a cross-origin
 *             image served without CORS headers taints the canvas, and the
 *             browser then refuses getImageData); the caller can fall back
 *             to a plain <img>.
 */
const DEFAULT_CELL = 6;  // grid pitch in css px
const GAMMA = 1.9;       // >1 keeps mid-tones light so only true darks go dense
const MIN_DOT = 0.35;    // dots smaller than this (px radius) are skipped

/*
 * Relative luminance of any CSS colour, including the color-mix() and
 * var() chains the themes are built from: the browser resolves it for us
 * when it paints a single pixel, so nothing here has to parse colour syntax.
 */
function luminance(ctx, color) {
    ctx.canvas.width = 1;
    ctx.canvas.height = 1;
    ctx.clearRect(0, 0, 1, 1);
    ctx.fillStyle = '#000';
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 1, 1);
    const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
    return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

function HalftoneImage({
    src,
    alt,
    className = '',
    style,
    tone = '--color-art',
    cell = DEFAULT_CELL,
    over,
    onUnavailable,
}) {
    const canvasRef = useRef(null);
    // Held in a ref so a caller's inline callback doesn't re-run the draw.
    const onUnavailableRef = useRef(onUnavailable);
    onUnavailableRef.current = onUnavailable;

    useEffect(() => {
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        const sampler = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
        const img = new Image();
        let cancelled = false;

        const draw = () => {
            if (cancelled || !img.complete || !img.naturalWidth) return;
            const w = canvas.clientWidth;
            const h = canvas.clientHeight;
            if (!w || !h) return;

            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            canvas.width = Math.round(w * dpr);
            canvas.height = Math.round(h * dpr);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            ctx.clearRect(0, 0, w, h);

            // Fit the image inside the box (object-fit: contain).
            const scale = Math.min(w / img.naturalWidth, h / img.naturalHeight);
            const iw = img.naturalWidth * scale;
            const ih = img.naturalHeight * scale;
            const ox = (w - iw) / 2;
            const oy = (h - ih) / 2;

            // One sample per cell: draw the image at grid resolution and let
            // the browser average each cell for us.
            const styles = getComputedStyle(document.documentElement);
            const toneColor = styles.getPropertyValue(tone).trim() || '#000';
            // A light print on a dark card is the same picture, drawn by its
            // highlights instead of its shadows.
            const negative = over
                ? luminance(sampler, toneColor) > luminance(sampler, styles.getPropertyValue(over).trim() || '#fff')
                : false;

            const cols = Math.max(1, Math.round(iw / cell));
            const rows = Math.max(1, Math.round(ih / cell));
            sampler.canvas.width = cols;
            sampler.canvas.height = rows;
            sampler.clearRect(0, 0, cols, rows);
            sampler.drawImage(img, 0, 0, cols, rows);

            let data;
            try {
                data = sampler.getImageData(0, 0, cols, rows).data;
            } catch {
                // Tainted canvas: the image loaded but its pixels are
                // off-limits, so there is no halftone to draw at all.
                cancelled = true;
                onUnavailableRef.current?.();
                return;
            }

            const cw = iw / cols;
            const ch = ih / rows;
            const maxR = Math.min(cw, ch) * 0.62; // full black slightly overlaps neighbours

            ctx.fillStyle = toneColor;
            ctx.beginPath();
            for (let y = 0; y < rows; y++) {
                for (let x = 0; x < cols; x++) {
                    const i = (y * cols + x) * 4;
                    const a = data[i + 3] / 255;
                    if (a < 0.05) continue;
                    const lum = (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) / 255;
                    const coverage = Math.pow(negative ? lum : 1 - lum, GAMMA);
                    // Area, not radius, tracks coverage, so tones read evenly.
                    const r = maxR * Math.sqrt(coverage * a);
                    if (r < MIN_DOT) continue;
                    const cx = ox + (x + 0.5) * cw;
                    const cy = oy + (y + 0.5) * ch;
                    ctx.moveTo(cx + r, cy);
                    ctx.arc(cx, cy, r, 0, Math.PI * 2);
                }
            }
            ctx.fill();
        };

        img.onload = draw;
        img.onerror = () => onUnavailableRef.current?.();
        // Needed before src for remote art: without it the pixels of a
        // cross-origin image can never be read. Same-origin images are
        // unaffected.
        img.crossOrigin = 'anonymous';
        img.src = src;

        const ro = new ResizeObserver(draw);
        ro.observe(canvas);
        const mo = new MutationObserver(draw);
        mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

        return () => {
            cancelled = true;
            ro.disconnect();
            mo.disconnect();
        };
    }, [src, tone, cell, over]);

    return <canvas ref={canvasRef} className={className} style={style} role="img" aria-label={alt} />;
}

export default HalftoneImage;
