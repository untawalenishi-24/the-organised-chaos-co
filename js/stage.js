(() => {
    'use strict';
    // What we do: the drawing is the stage. Each service has a line drawing and
    // three callouts, each tied to a part of it. Scrolling walks an unseen
    // pointer from part to part: the drawing answers, the callout appears and an
    // arrow is drawn to the part. Hovering or focusing a callout does the same.
    // On wide screens the section pins and the four services share one stage;
    // elsewhere each service is its own block, driven by its place on screen.
    const section = document.querySelector('.studio');
    if (!section) return;

    const NS = 'http://www.w3.org/2000/svg';
    const header = document.querySelector('.site-header');
    const pin = section.querySelector('.studio-pin');
    const copy = section.querySelector('.studio-copy');
    const count = section.querySelector('.studio-count');
    const wide = matchMedia('(min-width: 1000px)');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
    const numbers = text => text.trim().split(/\s+/).map(Number);

    const items = [...section.querySelectorAll('.studio-item')].map((element, index) => {
        const leads = element.querySelector('.studio-leads');
        const notes = [...element.querySelectorAll('.studio-note')].map(note => {
            const group = document.createElementNS(NS, 'g');
            const line = document.createElementNS(NS, 'path');
            const head = document.createElementNS(NS, 'path');
            line.setAttribute('class', 'lead-line');
            line.setAttribute('pathLength', '1');
            head.setAttribute('class', 'lead-head');
            group.append(line, head);
            leads.append(group);
            return { element: note, aim: numbers(note.dataset.aim), tip: numbers(note.dataset.tip), group, line, head };
        });
        return {
            element, index, notes, leads,
            tab: element.querySelector('.studio-tab'),
            canvas: element.querySelector('.studio-canvas'),
            slot: element.querySelector('[data-hairline-slot]'),
            stop: -1, hover: -1, shown: null,
        };
    });
    const figureOf = item => window.hairlineFigures?.[item.slot.dataset.hairlineSlot];

    let pinned = false;
    let active = -1;
    let pending = false;

    // The unseen pointer: the same pointer events a hand would send, at a part of the drawing.
    function point(item, stop) {
        const figure = figureOf(item);
        if (!figure) return;
        const rect = figure.stage.getBoundingClientRect();
        if (stop < 0) {
            figure.stage.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse', pointerId: 1 }));
            return;
        }
        const [x, y] = figure.at(...item.notes[stop].aim);
        figure.stage.dispatchEvent(new PointerEvent('pointermove', {
            pointerType: 'mouse', pointerId: 1, bubbles: true,
            clientX: rect.left + x / 400 * rect.width, clientY: rect.top + y / 320 * rect.height,
        }));
    }

    // Which callouts are out, which one is being pointed at, and where the drawing's attention is.
    function apply(item, force = false) {
        const on = pinned ? item.index === active : true;
        const current = !on ? -1 : item.hover >= 0 ? item.hover : item.stop;
        item.notes.forEach((note, index) => {
            note.element.classList.toggle('is-shown', on && (index <= item.stop || index === item.hover));
            note.element.classList.toggle('is-active', index === current);
            note.group.classList.toggle('is-active', index === current);
        });
        if (force || current !== item.shown) { item.shown = current; point(item, current); }
    }

    // Arrows: from the side of each callout that faces its part, to the part, in the canvas's own pixels.
    function drawLeads() {
        items.forEach(item => {
            const figure = figureOf(item);
            const width = item.canvas.offsetWidth, height = item.canvas.offsetHeight;
            if (!figure || !width) return;
            // Layout positions, not screen ones: a card waiting to appear is shifted by a transform.
            const stage = figure.stage;
            item.leads.setAttribute('viewBox', `0 0 ${width} ${height}`);
            item.notes.forEach(note => {
                const [sx, sy] = figure.at(...note.tip);
                const tip = [stage.offsetLeft + sx / 400 * stage.offsetWidth, stage.offsetTop + sy / 320 * stage.offsetHeight];
                const card = note.element;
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
                note.line.setAttribute('d', `M${f(start)}L${f(shoulder)}L${f(end)}`);
                note.head.setAttribute('d', `M${f(wing(.42))}L${f(end)}L${f(wing(-.42))}`);
            });
        });
    }

    // How far through its parts a service is, from 0 to 1: rest, then one part after another.
    const stopAt = amount => (amount < .14 ? -1 : amount < .43 ? 0 : amount < .72 ? 1 : 2);

    function update() {
        if (pinned) {
            const travel = Math.max(section.offsetHeight - pin.offsetHeight, 1);
            const position = clamp((header.offsetHeight - section.getBoundingClientRect().top) / travel) * items.length;
            const index = Math.min(items.length - 1, Math.floor(position));
            if (index !== active) {
                active = index;
                items.forEach(item => {
                    item.element.classList.toggle('is-active', item.index === active);
                    item.tab.setAttribute('aria-expanded', String(item.index === active));
                    item.hover = -1;
                });
                if (count) count.textContent = `${String(active + 1).padStart(2, '0')} | ${String(items.length).padStart(2, '0')}`;
            }
            items.forEach(item => { item.stop = item.index === active ? stopAt(position - active) : -1; apply(item); });
            return;
        }
        // Not pinned: each drawing walks through its parts as it crosses the screen.
        items.forEach(item => {
            const rect = item.canvas.getBoundingClientRect();
            const seen = rect.bottom > 0 && rect.top < innerHeight;
            const amount = clamp((innerHeight * .86 - rect.top) / (innerHeight * .74));
            const stop = seen ? stopAt(amount) : -1;
            if (stop !== item.stop) item.hover = -1;
            item.stop = stop;
            apply(item);
        });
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
            active = -1;
        }
        if (pinned) section.style.setProperty('--studio-length', `${Math.round(available + innerHeight * items.length * .9)}px`);
        else {
            active = -1;
            items.forEach(item => { item.element.classList.add('is-active'); item.tab.setAttribute('aria-expanded', 'true'); });
        }
        items.forEach(item => { item.shown = null; });
        update();
        drawLeads();
    }

    function schedule() {
        if (pending) return;
        pending = true;
        requestAnimationFrame(() => { pending = false; update(); });
    }

    items.forEach(item => {
        // A service's row jumps to that service; on the pinned stage that is a scroll position.
        item.tab.addEventListener('click', () => {
            if (!pinned) { item.canvas.scrollIntoView({ block: 'center', behavior: reduced.matches ? 'instant' : 'smooth' }); return; }
            const top = section.getBoundingClientRect().top + scrollY - header.offsetHeight;
            const travel = section.offsetHeight - pin.offsetHeight;
            scrollTo({ top: top + travel * (item.index + .3) / items.length, behavior: 'smooth' });
        });
        item.notes.forEach((note, index) => {
            const choose = () => { item.hover = index; apply(item); };
            const release = () => { if (item.hover === index) { item.hover = -1; apply(item); } };
            note.element.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse') choose(); });
            note.element.addEventListener('pointerleave', event => { if (event.pointerType === 'mouse') release(); });
            note.element.addEventListener('focus', choose);
            note.element.addEventListener('blur', release);
            note.element.addEventListener('click', choose);
        });
        // A hand on the drawing takes over; when it leaves, attention goes back to where scrolling had it.
        item.slot.addEventListener('pointerleave', event => { if (event.isTrusted) setTimeout(() => apply(item, true), 40); });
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
