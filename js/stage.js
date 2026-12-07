(() => {
    'use strict';
    // What we do: an opening panel of words alone, then the four services. Each
    // service is a title and a paragraph beside a line drawing that tells the
    // same thing; nothing is written on the drawings. When a service comes to
    // rest, an unseen pointer plays its drawing's short story once and holds on
    // the last picture. A hand on the drawing takes over.
    // On wide screens the section pins and the panels ride the scroll itself:
    // the words slide past and the drawings turn by on a wheel, so the page
    // answers every bit of travel. Elsewhere each service is its own block.
    const section = document.querySelector('.studio');
    if (!section) return;

    const header = document.querySelector('.site-header');
    const pin = section.querySelector('.studio-pin');
    const copy = section.querySelector('.studio-copy');
    const intro = section.querySelector('.studio-intro');
    const wide = matchMedia('(min-width: 1000px)');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));

    const items = [...section.querySelectorAll('.studio-item')].map((element, index) => ({
        element, index,
        canvas: element.querySelector('.studio-canvas'),
        slot: element.querySelector('[data-hairline-slot]'),
        on: false, timer: 0, held: null,
    }));
    // The opening panel, then each service, in the order the scroll meets them.
    // Each carries the pieces that move: its words, with how far they slide, and its drawing.
    const panels = [
        { element: intro, words: [[intro, 56]], canvas: null, offset: null },
        ...items.map(item => ({
            element: item.element, canvas: item.canvas, offset: null,
            words: [[item.element.querySelector('.studio-title'), 56], [item.element.querySelector('.studio-text'), 96]],
        })),
    ];
    const figureOf = item => window.hairlineFigures?.[item.slot.dataset.hairlineSlot];

    let pinned = false;
    let wanted = -1;
    let showTimer = 0;
    let pending = false;
    let watcher;

    // The unseen pointer: the same pointer events a hand would send, at a point of the drawing's own frame.
    function point(item, spot) {
        const figure = figureOf(item);
        if (!figure) return;
        if (!spot) {
            figure.stage.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse', pointerId: 1 }));
            return;
        }
        const rect = figure.stage.getBoundingClientRect();
        figure.stage.dispatchEvent(new PointerEvent('pointermove', {
            pointerType: 'mouse', pointerId: 1, bubbles: true,
            clientX: rect.left + spot[0] / 400 * rect.width, clientY: rect.top + spot[1] / 320 * rect.height,
        }));
    }

    // The drawing's story: its own lap, played once, resting on the last picture.
    const DWELL = 1500;
    function play(item) {
        clearTimeout(item.timer);
        const spots = (figureOf(item)?.tour || []).filter(Boolean);
        if (!spots.length) return;
        if (reduced.matches) { item.held = spots[spots.length - 1]; point(item, item.held); return; }
        let next = 0;
        const visit = () => {
            item.held = spots[next];
            point(item, item.held);
            if (++next < spots.length) item.timer = setTimeout(visit, DWELL);
        };
        item.timer = setTimeout(visit, 250);
    }
    function show(item, on) {
        if (item.on === on) return;
        item.on = on;
        if (on) { play(item); return; }
        clearTimeout(item.timer);
        item.held = null;
        point(item, null);
    }

    // The pin holds a little past the last service, so it leaves still in view.
    const TAIL = .3;

    function update() {
        if (!pinned) return;
        // One unit of travel per step: 0 is the opening panel, 1 the first service, and so on.
        const travel = Math.max(section.offsetHeight - pin.offsetHeight, 1);
        const place = clamp((header.offsetHeight - section.getBoundingClientRect().top) / travel) * (items.length + TAIL);
        panels.forEach((panel, index) => {
            // How far this panel is from its resting place: below 0 it is still to come, above 0 it has gone by.
            const offset = Math.round((place - index) * 1000) / 1000;
            if (offset === panel.offset) return;
            panel.offset = offset;
            const away = Math.abs(offset);
            panel.element.classList.toggle('is-near', away < 1);
            panel.element.classList.toggle('is-here', away < .5);
            if (away >= 1) return;
            // Set on the moving pieces themselves, so nothing else on the stage is restyled as the page travels.
            const shown = clamp(1 - away * 2.6).toFixed(3);
            panel.words.forEach(([element, slide]) => {
                element.style.opacity = shown;
                element.style.translate = `0 ${(-offset * slide).toFixed(1)}px`;
            });
            if (panel.canvas) {
                panel.canvas.style.opacity = clamp(1 - away * 1.9).toFixed(3);
                panel.canvas.style.transform = `translateY(-50%) rotate(${(-offset * 34).toFixed(2)}deg)`;
            }
        });
        // A service passed on the way to another stays quiet: only the one the page comes to rest on plays.
        const nearest = Math.round(place);
        const want = nearest >= 1 && Math.abs(place - nearest) < .1 ? nearest - 1 : -1;
        if (want === wanted) return;
        wanted = want;
        clearTimeout(showTimer);
        items.forEach(item => { if (item.index !== want) show(item, false); });
        if (want >= 0) showTimer = setTimeout(() => show(items[want], true), 180);
    }

    function measure() {
        const available = innerHeight - header.offsetHeight;
        pinned = wide.matches && !reduced.matches && available >= 600;
        section.classList.toggle('is-pinned', pinned);
        // The words must fit beside the stage, or the section does not pin.
        if (pinned && copy.offsetHeight + 24 > available) { pinned = false; section.classList.remove('is-pinned'); }
        wanted = -1;
        clearTimeout(showTimer);
        watcher?.disconnect();
        items.forEach(item => show(item, false));
        panels.forEach(panel => {
            panel.offset = null;
            [...panel.words.map(([element]) => element), panel.canvas].forEach(element => element?.removeAttribute('style'));
        });
        if (pinned) section.style.setProperty('--studio-length', `${Math.round(available + innerHeight * (items.length + TAIL) * .9)}px`);
        else if ('IntersectionObserver' in window) {
            // Not pinned: each drawing plays when most of it is on screen, and rests when it has gone.
            watcher = new IntersectionObserver(entries => entries.forEach(entry => {
                const item = items.find(candidate => candidate.canvas === entry.target);
                if (entry.intersectionRatio >= .55) show(item, true);
                else if (entry.intersectionRatio < .15) show(item, false);
            }), { threshold: [.15, .55] });
            items.forEach(item => watcher.observe(item.canvas));
        } else items.forEach(item => show(item, true));
        update();
    }

    function schedule() {
        if (pending) return;
        pending = true;
        requestAnimationFrame(() => { pending = false; update(); });
    }

    // A hand on the drawing takes over; when it leaves, the drawing goes back to the picture it was holding.
    items.forEach(item => item.slot.addEventListener('pointerleave', event => {
        if (event.isTrusted) setTimeout(() => { if (item.held) point(item, item.held); }, 40);
    }));

    // One step for the opening panel, then one for each service.
    window.pager?.scene(section, () => {
        if (!pinned) return null;
        const travel = section.offsetHeight - pin.offsetHeight;
        return panels.map((_, index) => index / (items.length + TAIL) * travel);
    }, true);

    addEventListener('scroll', schedule, { passive: true });
    addEventListener('resize', measure);
    addEventListener('load', measure);
    document.fonts?.ready.then(measure);
    document.addEventListener('hairline:ready', measure);
    wide.addEventListener('change', measure);
    reduced.addEventListener('change', measure);
    measure();
})();
