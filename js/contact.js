(() => {
    'use strict';
    // Contact: three cards stand in a column beside a desk drawing, and each card
    // points at its thing on the desk: the globe, the letter, the calendar. When
    // the drawing is on screen an unseen pointer visits each in turn; the thing
    // lifts, its card arrives and an arrow is drawn between them. Hovering a card
    // lifts its thing; hovering a thing lights its card. On phones the cards stay
    // in their stack below, and small labels on the drawing take the cards' place.
    const stageElement = document.querySelector('.contact-stage');
    if (!stageElement) return;

    const NS = 'http://www.w3.org/2000/svg';
    const canvas = stageElement.querySelector('.contact-canvas');
    const slot = canvas.querySelector('[data-hairline-slot]');
    const leads = canvas.querySelector('.contact-leads');
    const wide = matchMedia('(min-width: 1000px)');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
    const numbers = text => text.trim().split(/\s+/).map(Number);

    const cards = [...stageElement.querySelectorAll('.contact-item[data-part]')].map((element, index) => {
        // The phone label: the card's number and title, set on the drawing itself.
        const tag = document.createElement('span');
        const number = document.createElement('span');
        const title = document.createElement('strong');
        tag.className = 'studio-note contact-tag';
        tag.dataset.place = element.dataset.place;
        tag.setAttribute('aria-hidden', 'true');
        number.className = 'num';
        number.textContent = String(index + 1).padStart(2, '0');
        title.textContent = element.querySelector('.contact-card-title').textContent;
        tag.append(number, title);
        canvas.append(tag);
        const group = document.createElementNS(NS, 'g');
        const line = document.createElementNS(NS, 'path');
        const head = document.createElementNS(NS, 'path');
        line.setAttribute('class', 'lead-line');
        line.setAttribute('pathLength', '1');
        head.setAttribute('class', 'lead-head');
        group.append(line, head);
        leads.append(group);
        return { element, index, tag, group, line, head, part: element.dataset.part, aim: numbers(element.dataset.aim), tip: numbers(element.dataset.tip), tipNarrow: numbers(element.dataset.tipNarrow || element.dataset.tip) };
    });
    const figure = () => window.hairlineFigures?.desk;
    const SETTLED = cards.length;

    let stop = -1;
    let hover = -1;
    let shown = null;
    let played = false;
    let timer = 0;

    // The unseen pointer: the same pointer events a hand would send, at one of the things on the desk.
    function point(index) {
        const desk = figure();
        if (!desk) return;
        if (index < 0) { desk.stage.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse', pointerId: 1 })); return; }
        const rect = desk.stage.getBoundingClientRect();
        const [x, y] = desk.at(...cards[index].aim);
        desk.stage.dispatchEvent(new PointerEvent('pointermove', {
            pointerType: 'mouse', pointerId: 1, bubbles: true,
            clientX: rect.left + x / 400 * rect.width, clientY: rect.top + y / 320 * rect.height,
        }));
    }

    function apply(force = false) {
        const current = hover >= 0 ? hover : stop < SETTLED ? stop : -1;
        cards.forEach(card => {
            const out = card.index <= stop;
            card.element.classList.toggle('is-shown', out);
            card.group.classList.toggle('is-shown', wide.matches ? out : card.index === current);
            card.group.classList.toggle('is-active', card.index === current);
            card.tag.classList.toggle('is-active', card.index === current);
        });
        if (force || current !== shown) { shown = current; point(current); }
    }

    // Arrows: from the edge of each card (or phone label) that faces its thing, to the thing.
    function drawLeads() {
        const desk = figure();
        const width = canvas.offsetWidth, height = canvas.offsetHeight;
        if (!desk || !width) return;
        const stage = desk.stage;
        leads.setAttribute('viewBox', `0 0 ${width} ${height}`);
        cards.forEach(card => {
            const [sx, sy] = desk.at(...(wide.matches ? card.tip : card.tipNarrow));
            const tip = [stage.offsetLeft + sx / 400 * stage.offsetWidth, stage.offsetTop + sy / 320 * stage.offsetHeight];
            // Layout positions in the canvas's own pixels; a card is a neighbour of the canvas, a label is inside it.
            const source = wide.matches ? card.element : card.tag;
            const inside = source.offsetParent === canvas;
            const left = source.offsetLeft - (inside ? 0 : canvas.offsetLeft), top = source.offsetTop - (inside ? 0 : canvas.offsetTop);
            const right = left + source.offsetWidth, bottom = top + source.offsetHeight;
            const midX = (left + right) / 2;
            const level = clamp(tip[1], top + 28, bottom - 28);
            let start, shoulder;
            if (tip[0] > right + 12 || tip[0] < left - 12) {
                // From a side: level out of the card, then turn and meet the thing on a diagonal.
                const side = tip[0] > right ? 1 : -1;
                const edge = side > 0 ? right : left;
                const drop = Math.abs(tip[1] - level);
                start = [edge, level];
                shoulder = [drop >= 8 && drop < Math.abs(tip[0] - edge) - 24 ? tip[0] - side * drop : edge + side * 16, level];
            }
            else if (tip[1] > bottom) { start = [clamp(tip[0], left + 28, right - 28), bottom]; shoulder = [start[0], bottom + 12]; }
            else { start = [midX, top]; shoulder = [midX, top - 12]; }
            const angle = Math.atan2(tip[1] - shoulder[1], tip[0] - shoulder[0]);
            const end = [tip[0] - Math.cos(angle) * 5, tip[1] - Math.sin(angle) * 5];
            const wing = turn => [end[0] - Math.cos(angle + turn) * 8, end[1] - Math.sin(angle + turn) * 8];
            const f = pair => pair.map(value => value.toFixed(1)).join(' ');
            card.line.setAttribute('d', `M${f(start)}L${f(shoulder)}L${f(end)}`);
            card.head.setAttribute('d', `M${f(wing(.42))}L${f(end)}L${f(wing(-.42))}`);
        });
    }

    // Where the sequence ends: every card out on a wide screen; on a phone, where
    // one label shows at a time, the last thing keeps its label.
    const last = () => (wide.matches ? SETTLED : SETTLED - 1);
    function advance(next) {
        if (next !== stop) hover = -1;
        stop = next;
        apply();
    }
    // Once the desk is on screen the three things are visited in turn, once; the cards then stay.
    function play() {
        if (played) return;
        played = true;
        let next = 0;
        const visit = () => {
            advance(next);
            if (next++ < last()) timer = setTimeout(visit, 700);
        };
        timer = setTimeout(visit, 350);
    }

    function measure() {
        stageElement.classList.add('is-staged');
        shown = null;
        if (reduced.matches) { clearTimeout(timer); played = true; advance(wide.matches ? SETTLED : -1); }
        else if (played) { clearTimeout(timer); advance(last()); }
        else apply();
        drawLeads();
    }

    cards.forEach(card => {
        const choose = () => { hover = card.index; apply(); };
        const release = () => { if (hover === card.index) { hover = -1; apply(); } };
        card.element.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse') choose(); });
        card.element.addEventListener('pointerleave', event => { if (event.pointerType === 'mouse') release(); });
        card.element.addEventListener('focusin', choose);
        card.element.addEventListener('focusout', release);
    });
    // The drawing says which thing it is answering; that thing's card lights up.
    slot.addEventListener('hairline:read', event => {
        cards.forEach(card => card.element.classList.toggle('is-pointed', card.part === event.detail));
    });
    // A hand on the drawing takes over; when it leaves, attention goes back to where scrolling had it.
    slot.addEventListener('pointerleave', event => { if (event.isTrusted) setTimeout(() => apply(true), 40); });

    if ('IntersectionObserver' in window) new IntersectionObserver(entries => { if (entries.some(entry => entry.isIntersecting)) play(); }, { threshold: .5 }).observe(canvas);
    else play();
    addEventListener('resize', measure);
    addEventListener('load', measure);
    document.fonts?.ready.then(measure);
    document.addEventListener('hairline:ready', measure);
    wide.addEventListener('change', measure);
    reduced.addEventListener('change', measure);
    if ('ResizeObserver' in window) new ResizeObserver(() => drawLeads()).observe(stageElement);
    measure();
})();
