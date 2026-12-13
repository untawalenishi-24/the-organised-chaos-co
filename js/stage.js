(() => {
    'use strict';
    // What we do: the six services on one screen. A row of small drawings picks
    // the service, and its words and its large drawing turn into place. When a
    // service comes up, an unseen pointer plays its drawing's short story once
    // and holds on the last picture; a hand on the drawing takes over.
    // Without JavaScript the six follow one another down the page.
    const section = document.querySelector('.studio');
    if (!section) return;

    const pin = section.querySelector('.studio-pin');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const items = [...section.querySelectorAll('.studio-item')].map((element, index) => ({
        element, index, id: element.id,
        title: element.querySelector('.studio-title'),
        slot: element.querySelector('[data-hairline-slot]'),
        on: false, timer: 0, held: null,
    }));
    const figureOf = item => window.hairlineFigures?.[item.slot.dataset.hairlineSlot];
    let chosen = -1;
    let seen = false;
    let showTimer = 0;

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
        item.timer = setTimeout(visit, 100);
    }
    function show(item, on) {
        if (item.on === on) return;
        item.on = on;
        if (on) { play(item); return; }
        clearTimeout(item.timer);
        item.held = null;
        point(item, null);
    }
    // Only the chosen service plays, and only while the section is on screen.
    function perform() {
        clearTimeout(showTimer);
        items.forEach((item, index) => { if (index !== chosen || !seen) show(item, false); });
        if (seen) showTimer = setTimeout(() => show(items[chosen], true), reduced.matches ? 0 : 420);
    }

    // The row of services: each button wears the small drawing its service has in the list above.
    const row = document.createElement('div');
    row.className = 'studio-tabs';
    row.setAttribute('role', 'tablist');
    row.setAttribute('aria-label', 'Our six services');
    const tabs = items.map((item, index) => {
        const tab = document.createElement('button');
        tab.type = 'button';
        tab.className = 'studio-tab';
        tab.id = `tab-${item.id}`;
        tab.setAttribute('role', 'tab');
        tab.setAttribute('aria-controls', item.id);
        const drawing = document.querySelector(`.index a[href="#${item.id}"] .vg`)?.cloneNode(true);
        drawing?.classList.remove('is-armed');
        const name = document.createElement('span');
        name.className = 'studio-tab-name';
        name.textContent = item.title.textContent;
        if (drawing) tab.append(drawing);
        tab.append(name);
        tab.addEventListener('click', () => choose(index));
        item.element.setAttribute('role', 'tabpanel');
        item.element.setAttribute('aria-labelledby', tab.id);
        return tab;
    });
    row.append(...tabs);
    section.querySelector('.studio-list').setAttribute('role', 'presentation');
    pin.prepend(row);
    section.classList.add('is-picker');

    function choose(index) {
        if (index === chosen) return;
        chosen = index;
        items.forEach(({ element }, i) => {
            element.classList.toggle('is-here', i === index);
            element.classList.toggle('is-past', i < index);
            element.inert = i !== index;
        });
        tabs.forEach((tab, i) => {
            tab.setAttribute('aria-selected', String(i === index));
            tab.tabIndex = i === index ? 0 : -1;
        });
        perform();
    }
    row.addEventListener('keydown', event => {
        const to = { ArrowRight: chosen + 1, ArrowLeft: chosen - 1, Home: 0, End: items.length - 1 }[event.key];
        if (to === undefined) return;
        event.preventDefault();
        const index = (to + items.length) % items.length;
        choose(index);
        tabs[index].focus({ preventScroll: true });
    });

    // A finger drawn sideways turns to the next service, or back.
    let from = null;
    pin.addEventListener('touchstart', event => { from = event.touches.length === 1 ? [event.touches[0].clientX, event.touches[0].clientY] : null; }, { passive: true });
    pin.addEventListener('touchend', event => {
        if (!from) return;
        const x = event.changedTouches[0].clientX - from[0], y = event.changedTouches[0].clientY - from[1];
        from = null;
        if (Math.abs(x) < 48 || Math.abs(x) < Math.abs(y) * 1.6) return;
        const index = chosen - Math.sign(x);
        if (items[index]) choose(index);
    }, { passive: true });

    // A link to a service opens it; pager.js takes the page there.
    const named = hash => items.findIndex(item => `#${item.id}` === hash);
    const follow = () => { const index = named(location.hash); if (index >= 0) choose(index); };
    document.addEventListener('click', event => {
        const link = event.target instanceof Element && event.target.closest('a[href^="#"]');
        const index = link ? named(link.hash) : -1;
        if (index >= 0) choose(index);
    }, true);
    addEventListener('hashchange', follow);
    addEventListener('popstate', follow);

    // A hand on the drawing takes over; when it leaves, the drawing goes back to the picture it was holding.
    items.forEach(item => item.slot.addEventListener('pointerleave', event => {
        if (event.isTrusted) setTimeout(() => { if (item.held) point(item, item.held); }, 40);
    }));

    choose(Math.max(named(location.hash), 0));
    document.addEventListener('hairline:ready', event => {
        if (event.detail === items[chosen].slot.dataset.hairlineSlot) { show(items[chosen], false); perform(); }
    });
    if (!('IntersectionObserver' in window)) { seen = true; perform(); return; }
    new IntersectionObserver(entries => {
        const now = entries[entries.length - 1].intersectionRatio >= .4;
        if (now !== seen) { seen = now; perform(); }
    }, { threshold: [.15, .4, .6] }).observe(pin);
})();
