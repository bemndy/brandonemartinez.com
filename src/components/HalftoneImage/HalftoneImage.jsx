import { useEffect, useRef } from 'react';

/*
 * Renders an image as a halftone in the theme's art colour.
 *
 * The image is sampled on a square grid; each cell becomes one dot whose
 * area follows the cell's darkness (and its alpha, so transparent areas stay
 * empty). The result is a single-colour print of the photo that recolours
 * itself whenever the theme changes.
 *
 * Sized by CSS like an <img>; the canvas backing store is scaled by
 * devicePixelRatio so the dots stay crisp.
 */
const CELL = 6;          // grid pitch in css px
const GAMMA = 1.9;       // >1 keeps mid-tones light so only true darks go dense
const MIN_DOT = 0.35;    // dots smaller than this (px radius) are skipped

function HalftoneImage({ src, alt, className = '', style }) {
    const canvasRef = useRef(null);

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
            const cols = Math.max(1, Math.round(iw / CELL));
            const rows = Math.max(1, Math.round(ih / CELL));
            sampler.canvas.width = cols;
            sampler.canvas.height = rows;
            sampler.clearRect(0, 0, cols, rows);
            sampler.drawImage(img, 0, 0, cols, rows);
            const data = sampler.getImageData(0, 0, cols, rows).data;

            const cw = iw / cols;
            const ch = ih / rows;
            const maxR = Math.min(cw, ch) * 0.62; // full black slightly overlaps neighbours

            ctx.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--color-art').trim() || '#000';
            ctx.beginPath();
            for (let y = 0; y < rows; y++) {
                for (let x = 0; x < cols; x++) {
                    const i = (y * cols + x) * 4;
                    const a = data[i + 3] / 255;
                    if (a < 0.05) continue;
                    const lum = (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) / 255;
                    const dark = Math.pow(1 - lum, GAMMA);
                    // Area, not radius, tracks darkness, so tones read evenly.
                    const r = maxR * Math.sqrt(dark * a);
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
    }, [src]);

    return <canvas ref={canvasRef} className={className} style={style} role="img" aria-label={alt} />;
}

export default HalftoneImage;
