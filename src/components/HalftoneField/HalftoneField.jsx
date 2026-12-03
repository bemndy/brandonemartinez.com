import { useEffect, useRef } from 'react';
import { useTheme } from '../../ThemeContext';
import './HalftoneField.css';

/*
 * A full-screen halftone dot field.
 *
 * Everything is measured in CSS pixels and the canvas backing store is scaled
 * by devicePixelRatio, so the grid looks the same on a phone, a laptop and an
 * ultrawide: there are simply more dots on a bigger screen, never bigger ones.
 *
 * Dot size = a slowly drifting "tone" (the halftone image)
 *          + a lens around the pointer: dots swell in a ring and get pushed
 *            outward, so the spot under the cursor itself stays clear
 *          + rings that travel outward from every click/tap (or drag).
 *
 * The tone is weighted toward the page margins so the content column stays
 * clear for reading; dots only appear there when you touch them.
 */

const SPACING = 16;              // grid pitch, css px
const MAX_R = SPACING * 0.5;     // a dot at full tone touches its neighbours
const LENS_RADIUS = 60;          // clear centre of the cursor lens
const LENS_WIDTH = 85;           // thickness of the swollen ring
const POINTER_PUSH = 22;         // how far dots get shoved, px
const RIPPLE_SPEED = 520;        // px / s
const RIPPLE_WIDTH = 46;
const RIPPLE_LIFE = 1.8;         // s
const DRAG_RIPPLE_EVERY = 0.07;  // s between ripples while dragging
const IDLE_FRAME_MS = 40;        // ~25fps when nobody is touching it

const smoothstep = (a, b, x) => {
    const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
};

function HalftoneField() {
    const canvasRef = useRef(null);
    const { fieldOn } = useTheme();

    useEffect(() => {
        if (!fieldOn) return;
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        let w = 0, h = 0;
        let color = '#000';
        let rafId = null;
        let lastDraw = 0;
        let t = 0;
        let lastNow = performance.now();

        // Pointer, smoothed so the swell glides instead of snapping.
        const pointer = { x: -1e4, y: -1e4, sx: -1e4, sy: -1e4, energy: 0, target: 0, down: false, lastRipple: 0 };
        const ripples = [];

        const readColor = () => {
            color = getComputedStyle(document.documentElement).getPropertyValue('--color-art').trim() || '#000';
        };

        const resize = () => {
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            w = window.innerWidth;
            h = window.innerHeight;
            canvas.width = Math.round(w * dpr);
            canvas.height = Math.round(h * dpr);
            canvas.style.width = `${w}px`;
            canvas.style.height = `${h}px`;
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            draw();
        };

        function draw() {
            ctx.clearRect(0, 0, w, h);
            ctx.fillStyle = color;
            ctx.beginPath();

            // Content column, mirrored from App.css (46% capped at 660px;
            // 90% on mobile). Tone fades toward it.
            const mobile = w <= 768;
            const cx = w / 2;
            const halfCol = mobile ? w * 0.45 : Math.min(w * 0.23, 330);

            const ox = (w % SPACING) / 2 + SPACING / 2;
            const oy = (h % SPACING) / 2 + SPACING / 2;
            const px = pointer.sx, py = pointer.sy;
            const pE = pointer.energy;
            const twoLw2 = 2 * LENS_WIDTH * LENS_WIDTH;
            const lensReach = LENS_RADIUS + 3 * LENS_WIDTH;
            const twoRw2 = 2 * RIPPLE_WIDTH * RIPPLE_WIDTH;

            for (let y = oy; y < h; y += SPACING) {
                for (let x = ox; x < w; x += SPACING) {
                    // Halftone "image": two slow interfering waves, cubed so
                    // most of the page is light with a few dense pools.
                    const n = 0.5
                        + 0.25 * Math.sin(x * 0.0055 + t * 0.16 + Math.sin(y * 0.004 + t * 0.05) * 1.6)
                        + 0.25 * Math.sin(y * 0.0075 - t * 0.12 + Math.cos(x * 0.003) * 1.4);
                    const edge = mobile ? 0.3 : 0.12 + 0.88 * smoothstep(1.0, 1.9, Math.abs(x - cx) / halfCol);
                    let r = MAX_R * (0.04 + 0.06 * edge + 0.32 * n * n * n * n * edge);

                    let dx = 0, dy = 0;

                    // Over the text column, interaction is damped so it
                    // never buries what someone is reading.
                    const damp = 0.3 + 0.7 * edge;

                    if (pE > 0.001) {
                        const vx = x - px, vy = y - py;
                        const d2 = vx * vx + vy * vy;
                        if (d2 < lensReach * lensReach) {
                            const d = Math.sqrt(d2) || 1;
                            const off = d - LENS_RADIUS;
                            const inf = Math.exp(-(off * off) / twoLw2) * pE * damp;
                            // Inside the lens, shrink the tone toward nothing.
                            if (off < 0) r *= 1 - 0.85 * pE * (1 - d / LENS_RADIUS);
                            r += MAX_R * 0.95 * inf;
                            dx += (vx / d) * POINTER_PUSH * inf;
                            dy += (vy / d) * POINTER_PUSH * inf;
                        }
                    }

                    for (let i = 0; i < ripples.length; i++) {
                        const rp = ripples[i];
                        const age = t - rp.t0;
                        const R = age * RIPPLE_SPEED;
                        const vx = x - rp.x, vy = y - rp.y;
                        const d = Math.sqrt(vx * vx + vy * vy) || 1;
                        const off = d - R;
                        if (off > -3 * RIPPLE_WIDTH && off < 3 * RIPPLE_WIDTH) {
                            const inf = Math.exp(-(off * off) / twoRw2) * (1 - age / RIPPLE_LIFE) * rp.amp * damp;
                            r += MAX_R * 0.8 * inf;
                            dx += (vx / d) * 9 * inf;
                            dy += (vy / d) * 9 * inf;
                        }
                    }

                    if (r < 0.6) continue;
                    if (r > MAX_R * 1.15) r = MAX_R * 1.15;
                    const X = x + dx, Y = y + dy;
                    ctx.moveTo(X + r, Y);
                    ctx.arc(X, Y, r, 0, Math.PI * 2);
                }
            }
            ctx.fill();
        }

        function frame(now) {
            rafId = null;
            const dt = Math.min(0.05, (now - lastNow) / 1000);
            lastNow = now;
            t += dt;

            pointer.energy += (pointer.target - pointer.energy) * Math.min(1, dt * 6);
            pointer.sx += (pointer.x - pointer.sx) * Math.min(1, dt * 12);
            pointer.sy += (pointer.y - pointer.sy) * Math.min(1, dt * 12);

            for (let i = ripples.length - 1; i >= 0; i--) {
                if (t - ripples[i].t0 > RIPPLE_LIFE) ripples.splice(i, 1);
            }

            const busy = ripples.length > 0 || Math.abs(pointer.target - pointer.energy) > 0.01
                || Math.abs(pointer.x - pointer.sx) > 0.5 || Math.abs(pointer.y - pointer.sy) > 0.5;
            if (busy || now - lastDraw >= IDLE_FRAME_MS) {
                draw();
                lastDraw = now;
            }
            schedule();
        }

        function schedule() {
            if (reduceMotion || rafId !== null || document.hidden) return;
            rafId = requestAnimationFrame(frame);
        }

        const addRipple = (x, y, amp = 1) => {
            if (ripples.length > 24) ripples.shift();
            ripples.push({ x, y, t0: t, amp });
        };

        const onMove = (e) => {
            pointer.x = e.clientX;
            pointer.y = e.clientY;
            if (pointer.energy < 0.01) { pointer.sx = e.clientX; pointer.sy = e.clientY; }
            pointer.target = e.pointerType === 'touch' ? 0.6 : 1;
            if (pointer.down && t - pointer.lastRipple > DRAG_RIPPLE_EVERY) {
                addRipple(e.clientX, e.clientY, 0.55);
                pointer.lastRipple = t;
            }
        };
        const onDown = (e) => {
            if (e.button !== 0) return;
            pointer.down = true;
            onMove(e);
            addRipple(e.clientX, e.clientY, 1);
            pointer.lastRipple = t;
        };
        const onUp = (e) => {
            pointer.down = false;
            if (e.pointerType === 'touch') pointer.target = 0;
        };
        const onLeave = () => { pointer.target = 0; pointer.down = false; };
        const onVisibility = () => {
            if (document.hidden) {
                if (rafId !== null) cancelAnimationFrame(rafId);
                rafId = null;
            } else {
                lastNow = performance.now();
                schedule();
            }
        };

        readColor();
        resize();

        // Theme switches are a class change on <html>; repaint in the new ink.
        const observer = new MutationObserver(() => { readColor(); draw(); });
        observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

        window.addEventListener('resize', resize);
        document.addEventListener('visibilitychange', onVisibility);
        if (!reduceMotion) {
            window.addEventListener('pointermove', onMove, { passive: true });
            window.addEventListener('pointerdown', onDown, { passive: true });
            window.addEventListener('pointerup', onUp, { passive: true });
            window.addEventListener('pointercancel', onLeave, { passive: true });
            document.documentElement.addEventListener('pointerleave', onLeave);
            window.addEventListener('blur', onLeave);
        }
        schedule();

        return () => {
            if (rafId !== null) cancelAnimationFrame(rafId);
            observer.disconnect();
            window.removeEventListener('resize', resize);
            document.removeEventListener('visibilitychange', onVisibility);
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerdown', onDown);
            window.removeEventListener('pointerup', onUp);
            window.removeEventListener('pointercancel', onLeave);
            document.documentElement.removeEventListener('pointerleave', onLeave);
            window.removeEventListener('blur', onLeave);
        };
    }, [fieldOn]);

    if (!fieldOn) return null;
    return <canvas ref={canvasRef} className="halftone-field" aria-hidden="true" />;
}

export default HalftoneField;
