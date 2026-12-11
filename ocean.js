(() => {
    const canvas = document.querySelector('#ocean'), ctx = canvas.getContext('2d');
    const title = document.querySelector('#lab-title'), replay = document.querySelector('#replay');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const BG = '#1904a8', SPEED = 1.35, END = 11.8;
    const glyphs = '..:**/\\+x#', palette = ['#7660ff', '#a18aff', '#337fff', '#20cfff', '#a9eeff', '#ffffff'];
    const clamp = x => Math.max(0, Math.min(1, x)), smooth = x => { x = clamp(x); return x * x * (3 - 2 * x) };
    const mix = (a, b, t) => a + (b - a) * t;
    function hash(n) { let x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x) }
    let w, h, dpr, pts = [], letters = [], atlas = [], start = 0, raf = 0, finished = false;
    function resize() {
        const r = canvas.getBoundingClientRect(); w = r.width; h = r.height; dpr = Math.min(devicePixelRatio || 1, 2);
        canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        // Sprite atlas keeps tens of thousands of actual ASCII glyphs cheap to draw.
        atlas = palette.map(color => [4, 6, 9, 13, 19].map(size => Array.from(glyphs, ch => {
            const b = document.createElement('canvas'); b.width = b.height = 32; b.getContext('2d').font = `bold ${size * 1.5}px monospace`;
            const g = b.getContext('2d'); g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch, 16, 16); return b;
        })));
        const n = Math.min(28000, Math.max(10000, Math.round(w * h / 43)));
        pts = Array.from({ length: n }, (_, i) => ({ u: hash(i * 5 + 1) * 2 - 1, v: hash(i * 5 + 2) * 2 - 1, r: hash(i * 5 + 3), s: hash(i * 5 + 4), k: hash(i * 5 + 5), layer: i % 3 }));
        const text = title.textContent.trim(), fs = Math.min(w * .145, h * .23, 160);
        ctx.font = `400 ${fs}px Courier New, monospace`;
        const advance = ctx.measureText('M').width * .94;
        letters = Array.from(text, (ch, i) => ({ ch, x: w / 2 + (i - (text.length - 1) / 2) * advance, y: h / 2, fs, r: hash(i + 92) }));
        if (finished) render(END);
    }
    // Three folded sheets in a bounded volume. No horizon or vanishing point.
    function surface(p, t) {
        const a = t * SPEED, u = p.u, v = p.v, layer = p.layer;
        const slosh = Math.sin(a * 2.0 + layer * .85), twist = Math.sin(a * 1.3 + u * 2.7 + layer * .8);
        const fold = Math.sin(u * 4.5 - v * 2.9 - a * 2.5 + layer * 1.6);
        const fold2 = Math.sin(v * 4.2 + u * 2.1 + a * 1.7);
        const curl = Math.sin(v * 3.3 + a * 1.8 + u * 1.9);
        let X = u * .88 + v * .28 + slosh * .23 + Math.sin(v * 3.8 + a * 1.5) * .25 + fold * .12;
        let Y = v * .66 + u * .27 + fold * .29 + fold2 * .13 + twist * .16;
        let Z = Math.cos(u * 3.8 - v * 2.2 - a * 2.2 + layer * 1.4) * .55 + curl * .27;
        // compression and reflection at invisible acrylic walls
        const wall = x => { x = Math.abs(x) > 1.22 ? Math.sign(x) * (2.44 - Math.abs(x)) : x; return x };
        X = wall(X); Y = wall(Y);
        const depth = 1 + Z * .19;
        const ridge = Math.pow(1 - Math.abs(Math.cos(u * 4.5 - v * 2.9 - a * 2.5 + layer * 1.6)), 3);
        const foam = clamp(ridge * .85 + Math.max(0, Math.abs(X) - .85) * 1.4);
        const spray = foam * Math.pow(p.r, 5);
        return { x: w * (.5 + X * .58 * depth) + Math.sin(p.k * 80 + a * 5) * spray * 34, y: h * (.5 + Y * .66 * depth) + Math.cos(p.s * 80 + a * 6) * spray * 34, z: Z, foam, fold };
    }
    function render(t) {
        ctx.globalAlpha = 1; ctx.fillStyle = BG; ctx.fillRect(0, 0, w, h);
        const intro = smooth((t - .35) / 1.25), dissolve = smooth((t - 7.5) / 2.5), lock = smooth((t - 9.15) / 2.2);
        if (t < 10.8) {
            for (let i = 0; i < pts.length; i++) {
                const p = pts[i]; if (p.k > intro) continue;
                const q = surface(p, Math.min(t, 8.3));
                let x = q.x, y = q.y;
                if (t < 1.6) { x = mix(w / 2, x, intro); y = mix(h / 2, y, intro) }
                const target = letters[i % letters.length];
                if (dissolve > 0) { x = mix(x, target.x + (p.r - .5) * target.fs * .65, dissolve); y = mix(y, target.y + (p.s - .5) * target.fs * .85, dissolve) }
                const lit = q.foam * .66 + (q.z + 1) * .18;
                let color = lit > .76 ? 5 : lit > .59 ? 4 : lit > .42 ? 3 : lit > .26 ? 2 : p.layer === 0 ? 1 : 0;
                let si = q.foam > .72 && p.r > .55 ? 3 : q.z > .25 ? 2 : 1;
                if (p.s < .25) si = 0;
                if (dissolve > .2) si = Math.min(4, si + 1);
                const gi = Math.floor(p.k * glyphs.length + Math.floor(t * 12 + p.r * 3)) % glyphs.length;
                const alpha = intro * (.28 + .72 * clamp(lit + p.r * .38)) * (1 - smooth((t - 9.1) / 1.65));
                if (alpha < .02 || x < -25 || x > w + 25 || y < -25 || y > h + 25) continue;
                ctx.globalAlpha = alpha; const sz = 21; ctx.drawImage(atlas[color][si][gi], x - sz / 2, y - sz / 2, sz, sz);
            }
        }
        // Same glyph positions, typeface and renderer from scramble to final title.
        if (t > 8.0) {
            const arrive = smooth((t - 8) / 1.3);
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            for (let i = 0; i < letters.length; i++) {
                const l = letters[i]; if (l.ch === ' ') continue;
                const stable = t > 9.55 + l.r * 1.65;
                const ch = stable ? l.ch : glyphs[Math.floor(t * 17 + l.r * 97) % glyphs.length];
                const jitter = (1 - lock) * 5;
                ctx.font = `400 ${l.fs}px Courier New, monospace`;
                ctx.globalAlpha = arrive * (stable ? 1 : .62 + .38 * hash(Math.floor(t * 16) + i * 31));
                ctx.fillStyle = stable ? '#ffffff' : palette[3 + Math.floor(hash(Math.floor(t * 15) + i) * 3)];
                ctx.fillText(ch, l.x + Math.sin(t * 19 + i) * jitter, l.y + Math.cos(t * 17 + i) * jitter);
            }
        }
        ctx.globalAlpha = 1;
    }
    function tick(now) { const t = Math.min(END, (now - start) / 1000); render(t); if (t < END) raf = requestAnimationFrame(tick); else finished = true; }
    function play() { cancelAnimationFrame(raf); finished = false; if (reduced.matches) { finished = true; render(END); return } start = performance.now(); raf = requestAnimationFrame(tick) }
    addEventListener('resize', resize); replay.addEventListener('click', play); reduced.addEventListener('change', play); resize(); play();
})();
