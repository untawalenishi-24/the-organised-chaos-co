(() => {
    'use strict';
    // The thinking behind the name, acted out above its two words. Sheets,
    // coins, boxes and people drift about on the Chaos side, and file into rows
    // on the Organised side. A few are always out and moving: the rows never
    // use up the energy. The pointer stirs whatever it passes.
    const strip = document.querySelector('.drift');
    const canvas = strip?.querySelector('canvas');
    const pen = canvas?.getContext('2d');
    if (!pen) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const ROWS = 3;
    const INK = '#d2bc9f', BRIGHT = '#f3e6d3', PLATE = '#2b1b13', DIM = '#94786a';
    let width = 0, height = 0, cell = 0, cols = 0, pieces = [], frame = 0, last = 0, next = 0, seen = false, gathered = false;
    const hand = { x: -999, y: -999 };
    const random = (from, to) => from + Math.random() * (to - from);

    const loose = () => ({ x: random(width * .56, width - cell * .6), y: random(cell * .6, height - cell * .6), turn: random(-1.1, 1.1) });
    const slot = piece => ({ x: (Math.floor(piece.id / ROWS) + .5) * cell + piece.inset, y: (piece.id % ROWS + .5) * (height / ROWS), turn: 0 });

    function build() {
        const box = strip.getBoundingClientRect();
        const ratio = Math.min(devicePixelRatio || 1, 2);
        if (box.width === width && box.height === height) return;
        width = box.width; height = box.height;
        canvas.width = width * ratio; canvas.height = height * ratio;
        pen.setTransform(ratio, 0, 0, ratio, 0, 0);
        cell = height / ROWS;
        cols = Math.floor(width * .47 / cell);
        const inset = (width * .47 - cols * cell) / 2;
        const still = reduced.matches || gathered;
        pieces = Array.from({ length: cols * ROWS }, (_, id) => {
            const piece = { id, inset, kind: (id * 7 + Math.floor(id / ROWS)) % 4, vx: 0, vy: 0, vt: 0, out: id >= cols * ROWS - Math.round(cols * ROWS / 4), sway: random(0, 6.3), since: random(0, 5) };
            piece.goal = piece.out ? loose() : slot(piece);
            // Everything starts out loose, across the whole strip, and gathers when it is first seen.
            Object.assign(piece, still ? piece.goal : { x: random(0, width), y: random(0, height), turn: random(-2, 2) });
            return piece;
        });
        draw();
    }

    function shape(kind, s) {
        pen.beginPath();
        if (kind === 0) pen.roundRect(-s * .62, -s * .8, s * 1.24, s * 1.6, s * .18);
        else if (kind === 1) pen.arc(0, 0, s * .72, 0, 7);
        else if (kind === 2) pen.roundRect(-s * .7, -s * .7, s * 1.4, s * 1.4, s * .24);
        else { pen.moveTo(-s * .56, s * .72); pen.quadraticCurveTo(0, s * 1.02, s * .56, s * .72); pen.lineTo(s * .3, -s * .2); pen.lineTo(-s * .3, -s * .2); pen.closePath(); }
        pen.fill(); pen.stroke();
        if (kind === 3) { pen.beginPath(); pen.arc(0, -s * .52, s * .4, 0, 7); pen.fill(); pen.stroke(); return; }
        pen.strokeStyle = DIM;
        pen.beginPath();
        if (kind === 0) { pen.moveTo(-s * .3, -s * .38); pen.lineTo(s * .3, -s * .38); pen.moveTo(-s * .3, 0); pen.lineTo(s * .3, 0); pen.moveTo(-s * .3, s * .38); pen.lineTo(s * .06, s * .38); }
        else if (kind === 1) pen.arc(0, 0, s * .46, 0, 7);
        else { pen.moveTo(-s * .7, -s * .22); pen.lineTo(s * .7, -s * .22); }
        pen.stroke();
    }
    function draw() {
        pen.clearRect(0, 0, width, height);
        pen.lineWidth = 1.1; pen.lineJoin = pen.lineCap = 'round'; pen.fillStyle = PLATE;
        // The places waiting in the rows, as faint dots.
        pen.fillStyle = '#4f3b2e';
        pieces.forEach(piece => { const place = slot(piece); pen.beginPath(); pen.arc(place.x, place.y, 1.6, 0, 7); pen.fill(); });
        pen.fillStyle = PLATE;
        pieces.forEach(piece => {
            pen.save();
            pen.translate(piece.x, piece.y);
            pen.rotate(piece.turn);
            pen.strokeStyle = piece.out ? BRIGHT : INK;
            shape(piece.kind, cell * .38);
            pen.restore();
        });
    }
    function step(now) {
        frame = 0;
        const dt = Math.min((now - last) / 1000 || .016, .04);
        last = now;
        // Every so often one goes out and the one that has been out longest comes home.
        if (now > next) {
            next = now + 1100;
            const out = pieces.filter(piece => piece.out).sort((a, b) => b.since - a.since);
            const home = pieces.filter(piece => !piece.out);
            if (out[0] && home.length) {
                out[0].out = false; out[0].goal = slot(out[0]);
                const leaver = home[Math.floor(Math.random() * home.length)];
                leaver.out = true; leaver.since = 0; leaver.goal = loose();
            }
        }
        pieces.forEach(piece => {
            piece.since += dt;
            let { x, y, turn } = piece.goal;
            if (piece.out) {
                x += Math.sin(now / 1700 + piece.sway) * cell * .9;
                y += Math.cos(now / 1300 + piece.sway * 2) * cell * .32;
                turn += Math.sin(now / 2100 + piece.sway) * .7;
            }
            const pull = piece.out ? 5 : 26, drag = piece.out ? 3 : 8.5;
            piece.vx += ((x - piece.x) * pull - piece.vx * drag) * dt;
            piece.vy += ((y - piece.y) * pull - piece.vy * drag) * dt;
            piece.vt += ((turn - piece.turn) * pull - piece.vt * drag) * dt;
            const dx = piece.x - hand.x, dy = piece.y - hand.y, near = Math.hypot(dx, dy), reach = cell * 1.9;
            if (near < reach && near > 0) {
                const push = (1 - near / reach) * 1500 * dt;
                piece.vx += dx / near * push; piece.vy += dy / near * push; piece.vt += (dx > 0 ? 1 : -1) * push * .012;
            }
            piece.x += piece.vx * dt; piece.y += piece.vy * dt; piece.turn += piece.vt * dt;
        });
        draw();
        wake();
    }
    function wake() { if (seen && !frame && !reduced.matches && !document.hidden) frame = requestAnimationFrame(step); }

    strip.addEventListener('pointermove', event => { const box = strip.getBoundingClientRect(); hand.x = event.clientX - box.left; hand.y = event.clientY - box.top; });
    strip.addEventListener('pointerleave', () => { hand.x = hand.y = -999; });
    document.addEventListener('visibilitychange', () => { last = performance.now(); wake(); });
    reduced.addEventListener('change', () => { width = 0; build(); wake(); });
    new ResizeObserver(build).observe(strip);
    new IntersectionObserver(entries => {
        seen = entries[entries.length - 1].isIntersecting;
        if (!seen) return;
        // A moment in full disorder first, so there is something to put right.
        if (!gathered) { gathered = true; next = performance.now() + 4200; }
        last = performance.now();
        wake();
    }, { threshold: .4 }).observe(strip);
    build();
})();
