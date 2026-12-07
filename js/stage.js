(() => {
    'use strict';
    // What we do: the words carry the information and the drawing illustrates it.
    // Beside each drawing sit a title and a paragraph, nothing else; on the
    // drawing sits one word naming the service, with an arrow to its subject.
    // When a service arrives, an unseen pointer plays the drawing's own short
    // story once and holds on its last picture. A hand on the drawing takes over.
    // On wide screens the section pins: an opening panel and the four services
    // share one stage, one step each. Elsewhere each service is its own block.
    const section = document.querySelector('.studio');
    if (!section) return;

    const NS = 'http://www.w3.org/2000/svg';
    const header = document.querySelector('.site-header');
    const pin = section.querySelector('.studio-pin');
    const copy = section.querySelector('.studio-copy');
    const wide = matchMedia('(min-width: 1000px)');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
    const numbers = text => text.trim().split(/\s+/).map(Number);

    const items = [...section.querySelectorAll('.studio-item')].map((element, index) => {
        const leads = element.querySelector('.studio-leads');
        const label = element.querySelector('.studio-note');
        const group = document.createElementNS(NS, 'g');
        const line = document.createElementNS(NS, 'path');
        const head = document.createElementNS(NS, 'path');
        line.setAttribute('class', 'lead-line');
        line.setAttribute('pathLength', '1');
        head.setAttribute('class', 'lead-head');
        group.append(line, head);
        leads.append(group);
        return {
            element, index, leads, label, group, line, head,
            tip: numbers(label.dataset.tip),
            canvas: element.querySelector('.studio-canvas'),
            slot: element.querySelector('[data-hairline-slot]'),
            on: false, timer: 0, held: null,
        };
    });
    const figureOf = item => window.hairlineFigures?.[item.slot.dataset.hairlineSlot];

    let pinned = false;
    let active = -1;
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
        item.timer = setTimeout(visit, 450);
    }
    function show(item, on) {
        if (item.on === on) return;
        item.on = on;
        item.label.classList.toggle('is-active', on);
        item.group.classList.toggle('is-active', on);
        if (on) { play(item); return; }
        clearTimeout(item.timer);
        item.held = null;
        point(item, null);
    }

    // The arrow: from the side of the word that faces the drawing's subject, to the subject, in the canvas's own pixels.
    function drawLeads() {
        items.forEach(item => {
            const figure = figureOf(item);
            const width = item.canvas.offsetWidth, height = item.canvas.offsetHeight;
            if (!figure || !width) return;
            // Layout positions, not screen ones: a word waiting to appear is shifted by a transform.
            const stage = figure.stage;
            item.leads.setAttribute('viewBox', `0 0 ${width} ${height}`);
            const [sx, sy] = figure.at(...item.tip);
            const tip = [stage.offsetLeft + sx / 400 * stage.offsetWidth, stage.offsetTop + sy / 320 * stage.offsetHeight];
            const card = item.label;
            const left = card.offsetLeft, right = left + card.offsetWidth, top = card.offsetTop, bottom = top + card.offsetHeight;
            const midX = (left + right) / 2, midY = (top + bottom) / 2;
            let start, shoulder;
            if (tip[0] > right + 12) { start = [right, midY]; shoulder = [right + 14, midY]; }
            else if (tip[0] < left - 12) { start = [left, midY]; shoulder = [left - 14, midY]; }
            else if (tip[1] > bottom) { start = [midX, bottom]; shoulder = [midX, bottom + 10]; }
            else { start = [midX, top]; shoulder = [midX, top - 10]; }
            const angle = Math.atan2(tip[1] - shoulder[1], tip[0] - shoulder[0]);
            const end = [tip[0] - Math.cos(angle) * 5, tip[1] - Math.sin(angle) * 5];
            const wing = turn => [end[0] - Math.cos(angle + turn) * 8, end[1] - Math.sin(angle + turn) * 8];
            const f = pair => pair.map(value => value.toFixed(1)).join(' ');
            item.line.setAttribute('d', `M${f(start)}L${f(shoulder)}L${f(end)}`);
            item.head.setAttribute('d', `M${f(wing(.42))}L${f(end)}L${f(wing(-.42))}`);
        });
    }

    // The opening panel's share of the scroll, in services.
    const INTRO = .5;

    function update() {
        if (!pinned) return;
        // The opening panel takes a short first stretch; the services share the rest evenly.
        const travel = Math.max(section.offsetHeight - pin.offsetHeight, 1);
        const position = clamp((header.offsetHeight - section.getBoundingClientRect().top) / travel) * (items.length + INTRO) - INTRO;
        const index = clamp(Math.floor(position), 0, items.length - 1);
        section.classList.toggle('is-intro', position < 0);
        if (index !== active) {
            active = index;
            items.forEach(item => item.element.classList.toggle('is-active', item.index === active));
        }
        // A service passed on the way to another stays quiet: only the one the page comes to rest on plays.
        const want = position < 0 ? -1 : index;
        if (want === wanted) return;
        wanted = want;
        clearTimeout(showTimer);
        items.forEach(item => { if (item.index !== want) show(item, false); });
        if (want >= 0) showTimer = setTimeout(() => show(items[want], true), 260);
    }

    function measure() {
        section.classList.remove('is-pinned');
        const available = innerHeight - header.offsetHeight;
        pinned = wide.matches && !reduced.matches && available >= 600;
        section.classList.toggle('is-pinned', pinned);
        // The words must fit beside the stage with one service open, or the section does not pin.
        if (pinned) {
            items.forEach(item => item.element.classList.toggle('is-active', item.index === Math.max(active, 0)));
            if (copy.offsetHeight + 24 > available) { pinned = false; section.classList.remove('is-pinned'); }
        }
        active = -1;
        wanted = -1;
        clearTimeout(showTimer);
        watcher?.disconnect();
        items.forEach(item => show(item, false));
        if (pinned) section.style.setProperty('--studio-length', `${Math.round(available + innerHeight * (items.length + INTRO) * .9)}px`);
        else {
            section.classList.remove('is-intro');
            items.forEach(item => item.element.classList.add('is-active'));
            // Not pinned: each drawing plays when most of it is on screen, and rests when it has gone.
            if ('IntersectionObserver' in window) {
                watcher = new IntersectionObserver(entries => entries.forEach(entry => {
                    const item = items.find(candidate => candidate.canvas === entry.target);
                    if (entry.intersectionRatio >= .55) show(item, true);
                    else if (entry.intersectionRatio < .15) show(item, false);
                }), { threshold: [.15, .55] });
                items.forEach(item => watcher.observe(item.canvas));
            } else items.forEach(item => show(item, true));
        }
        update();
        drawLeads();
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
        return [0, ...items.map(item => (item.index + .5 + INTRO) / (items.length + INTRO) * travel)];
    });

    addEventListener('scroll', schedule, { passive: true });
    addEventListener('resize', measure);
    addEventListener('load', measure);
    document.fonts?.ready.then(measure);
    document.addEventListener('hairline:ready', measure);
    wide.addEventListener('change', measure);
    reduced.addEventListener('change', measure);
    measure();
})();
