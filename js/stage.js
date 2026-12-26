(() => {
    'use strict';
    // What we do: three disciplines, each a line drawing over its words, all of it
    // on the page. When a drawing comes on screen an unseen pointer plays its
    // short story once and it holds on the last picture; a hand on the drawing
    // takes over. Drawings that arrive together start one after another.
    const items = [...document.querySelectorAll('.studio-item')].map(element => ({
        slot: element.querySelector('[data-hairline-slot]'), seen: false, told: false, timer: 0, held: null, time: Infinity,
    }));
    if (!items.length) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const DWELL = 700, APART = 90;
    const figureOf = item => window.hairlineFigures?.[item.slot.dataset.hairlineSlot];
    let free = 0;

    // The unseen pointer: the same pointer events a hand would send, at a point of the drawing's own frame.
    function point(item, spot) {
        item.held = spot;
        const { stage } = figureOf(item);
        const rect = stage.getBoundingClientRect();
        if (!rect.width) return;
        stage.dispatchEvent(new PointerEvent('pointermove', {
            pointerType: 'mouse', pointerId: 1, bubbles: true,
            clientX: rect.left + spot[0] / 400 * rect.width, clientY: rect.top + spot[1] / 320 * rect.height,
        }));
    }
    function play(item, time = item.time) {
        item.time = time;
        const figure = figureOf(item);
        if (!figure || !item.seen || item.told) return;
        const spots = (figure.tour || []).filter(Boolean);
        item.told = true;
        if (!spots.length) return;
        if (reduced.matches) { point(item, spots[spots.length - 1]); return; }
        // Passing quickly there is time for one picture, the last; otherwise the whole story.
        const dwell = Math.min(DWELL, (time * .6 - 450) / Math.max(spots.length - 1, 1));
        const stops = dwell < 260 ? spots.slice(-1) : spots;
        const now = performance.now();
        const start = Math.max(now, free);
        free = start + APART;
        let next = 0;
        const visit = () => {
            point(item, stops[next]);
            if (++next < stops.length) item.timer = setTimeout(visit, dwell);
        };
        item.timer = setTimeout(visit, start - now);
    }

    items.forEach(item => {
        // When a hand leaves, the drawing goes back to the picture it was holding.
        item.slot.addEventListener('pointerenter', event => { if (event.isTrusted) clearTimeout(item.timer); });
        item.slot.addEventListener('pointerleave', event => {
            if (event.isTrusted) setTimeout(() => { if (item.held) point(item, item.held); }, 40);
        });
    });
    document.addEventListener('hairline:ready', event => {
        const item = items.find(({ slot }) => slot.dataset.hairlineSlot === event.detail);
        if (item) play(item);
    });
    if (!('IntersectionObserver' in window)) { items.forEach(item => { item.seen = true; play(item); }); return; }
    items.forEach(item => whenSeen(item.slot, .35, (pace, time) => { item.seen = true; play(item, time); }));
})();
