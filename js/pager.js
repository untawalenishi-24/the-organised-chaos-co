(() => {
    'use strict';
    // The page scrolls the way every page does: the browser moves it, exactly as
    // far and as fast as the hand asks, and it is never pulled back. This script
    // only knows where the page's screens are (any element marked data-stop), so that
    //   a link or the menu travels to a whole screen, centred under the header;
    //   a wheel or trackpad that stops just short of a screen is eased over the last
    //     small stretch, always onwards in the direction it was already going;
    //   drawings wait until the page has slowed down before they start.
    // A finger, the keyboard and the scrollbar are left entirely to the browser.
    const root = document.documentElement;
    const header = document.querySelector('.site-header');
    if (!header) return;

    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
    const footer = document.querySelector('.footer');
    const last = document.querySelector('main > section:last-of-type');
    const probe = document.createElement('div');
    probe.className = 'pager-probe';
    probe.setAttribute('aria-hidden', 'true');
    document.body.append(probe);

    const EASE = .1;        // how much of a screen the page may finish by itself
    const CALM = .7;        // pixels a millisecond: slower than this, a drawing may start
    const QUIET = 130;      // milliseconds without movement before the page counts as at rest
    let stops = [];
    let room = 0;
    let pending = false;

    // Where an element sits on the page, from its layout: transforms in play do not move it.
    const topOf = element => {
        let y = 0;
        for (let node = element; node; node = node.offsetParent) y += node.offsetTop;
        return y;
    };
    const nearest = (y = scrollY) => stops.reduce((best, stop, index) => (Math.abs(stop.y - y) < Math.abs(stops[best].y - y) ? index : best), 0);

    function build() {
        pending = false;
        const on = !reduced.matches;
        root.classList.toggle('is-paged', on);
        pager.active = on;
        if (!on) { stops = []; return; }
        // The screen without the browser's own bars, so the stops hold still when those bars come and go.
        const view = probe.offsetHeight || innerHeight;
        const head = header.offsetHeight;
        room = view - head;
        const closing = !!last && !!footer && last.firstElementChild.offsetHeight + 32 + footer.offsetHeight <= room;
        last?.classList.toggle('is-closing', closing);
        if (closing) root.style.setProperty('--footer-height', `${footer.offsetHeight}px`);
        const limit = Math.max(root.scrollHeight - view, 0);
        const list = [];
        const add = (y, panel, parts = [panel]) => list.push({ y: clamp(Math.round(y), 0, limit), panel, parts });
        const walk = (element, bounds) => {
            if (!element.offsetParent) return;
            const start = topOf(element) - head;
            if (element.dataset.stop === 'top') { add(0, element); return; }
            const height = element.offsetHeight;
            const centre = start - (room - height) / 2;
            // A part is centred on the screen, but never so far that the neighbouring section shows.
            if (height <= room + 8) { add(bounds && bounds[1] > bounds[0] ? clamp(centre, bounds[0], bounds[1]) : centre, element); return; }
            const parts = [...element.querySelectorAll('[data-stop]')].filter(part => part.parentElement.closest('[data-stop]') === element);
            if (parts.length) { gather(parts, bounds || [start, start + height - room]); return; }
            // Taller than the screen with nothing inside to stop on: it opens at its top.
            add(start, element);
        };
        // Neighbouring parts that fit on one screen together are one stop.
        const gather = (parts, bounds) => {
            let group = null;
            const close = () => {
                if (!group) return;
                if (group.parts.length === 1) walk(group.parts[0], bounds);
                else add(clamp(group.top - head - (room - group.bottom + group.top) / 2, ...bounds), group.parts[0], group.parts);
                group = null;
            };
            parts.filter(part => part.offsetParent).map(part => ({ part, top: topOf(part), bottom: topOf(part) + part.offsetHeight }))
                .sort((a, b) => a.top - b.top).forEach(({ part, top, bottom }) => {
                    if (group && Math.max(group.bottom, bottom) - group.top <= room - 16) {
                        group.parts.push(part);
                        group.bottom = Math.max(group.bottom, bottom);
                        return;
                    }
                    close();
                    group = { parts: [part], top, bottom };
                });
            close();
        };
        [...document.querySelectorAll('[data-stop]')].filter(element => !element.parentElement.closest('[data-stop]')).forEach(element => walk(element));
        const end = { y: limit, panel: footer || document.body, parts: [footer || document.body] };
        list.push(end);
        list.sort((a, b) => a.y - b.y);
        const kept = [];
        list.forEach(stop => { if (!kept.length || stop.y - kept[kept.length - 1].y >= room * .12) kept.push(stop); });
        if (kept[kept.length - 1] !== end) kept[kept.length - 1] = end;
        // A stop that shows nothing its neighbours do not already show whole is left out.
        const shows = (stop, part) => {
            const top = topOf(part) - head;
            return top >= stop.y - 4 && top + part.offsetHeight <= stop.y + room + 4;
        };
        for (let index = kept.length - 2; index > 0; index--) {
            const before = kept[index - 1], after = kept[index + 1];
            if (after.y - before.y < room && kept[index].parts.every(part => shows(before, part) || shows(after, part))) kept.splice(index, 1);
        }
        // The last section shares its screen with the footer when both fit: one stop for the two.
        if (closing && kept.length > 1 && last.contains(kept[kept.length - 2].panel)) { end.panel = last; end.parts = [last]; kept.splice(-2, 1); }
        // The page opens at its very top, not a pixel below it.
        if (kept.length && kept[0].y < 3) kept[0].y = 0;
        stops = kept;
    }
    function schedule() {
        if (pending) return;
        pending = true;
        requestAnimationFrame(build);
    }

    // What waits for the page to slow down.
    const waiting = new Set();
    let moving = false, speed = 0, way = 0, before = scrollY, beforeAt = performance.now(), quiet = 0, wheeled = false;
    const begin = () => { const ready = [...waiting]; waiting.clear(); ready.forEach(start => start()); };
    function rest() {
        moving = false;
        speed = 0;
        begin();
        if (!wheeled || !pager.active) return;
        wheeled = false;
        const next = way > 0 ? stops.find(stop => stop.y > scrollY + 5) : [...stops].reverse().find(stop => stop.y < scrollY - 5);
        if (next && Math.abs(next.y - scrollY) <= room * EASE) scrollTo({ top: next.y, behavior: 'smooth' });
    }
    addEventListener('wheel', event => { if (!event.ctrlKey) wheeled = true; }, { passive: true });
    addEventListener('touchstart', () => { wheeled = false; }, { passive: true });
    addEventListener('scroll', () => {
        const now = performance.now(), y = scrollY;
        if (y !== before) {
            way = Math.sign(y - before);
            speed = Math.abs(y - before) / Math.max(now - beforeAt, 8);
        }
        // The first movement after a rest says nothing about the pace yet.
        if (!moving) speed = Infinity;
        before = y;
        beforeAt = now;
        moving = true;
        if (speed < CALM && waiting.size) begin();
        clearTimeout(quiet);
        quiet = setTimeout(rest, QUIET);
    }, { passive: true });

    // The stop an element lives on.
    function find(goal) {
        const index = stops.findIndex(stop => stop.parts.some(part => goal.contains(part) || part.contains(goal)));
        return index < 0 && stops.length ? nearest(clamp(topOf(goal) - header.offsetHeight, 0, stops[stops.length - 1].y)) : index;
    }
    function travel(index, behavior = 'smooth') {
        if (!stops[index]) return false;
        wheeled = false;
        scrollTo({ top: stops[index].y, behavior });
        return true;
    }

    // To the screen a thing lives on; or, where that screen would leave it low down or cut off, to the thing itself.
    function visit(goal, behavior) {
        const index = find(goal);
        if (!stops[index]) return false;
        const head = header.offsetHeight, top = topOf(goal) - head, height = goal.offsetHeight, from = top - stops[index].y;
        if (from < room * .45 && (from + height <= room + 8 || from < 8)) return travel(index, behavior);
        wheeled = false;
        scrollTo({ top: Math.max(height < room ? top - (room - height) / 2 : top, 0), behavior: behavior || 'smooth' });
        return true;
    }

    // A link to a section travels to that section's screen.
    document.addEventListener('click', event => {
        if (!pager.active || event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        const link = event.target instanceof Element && event.target.closest('a[href^="#"]');
        if (!link || link.classList.contains('skip-link') || link.hash.length < 2) return;
        const goal = document.getElementById(link.hash.slice(1));
        if (!goal || !visit(goal)) return;
        event.preventDefault();
        history.pushState(null, '', link.hash);
    });
    // Arriving from another page at a section: open there, without travelling.
    function open() {
        const goal = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
        if (!goal || !pager.active) return;
        build();
        visit(goal, 'instant');
    }

    const pager = window.pager = {
        active: false,
        refresh: schedule,
        get stops() { return stops.map(stop => ({ ...stop })); },
        // Travel to the screen nearest a scroll position.
        reach(y) { if (stops.length) travel(nearest(y)); },
        // Travel to the screen an element lives on.
        show(element) { return pager.active && visit(element); },
    };
    // Calls on() once an element is on screen and the page has slowed down, and off() when it leaves.
    window.whenSeen = (element, threshold, on, off) => {
        let inside = false;
        const observer = new IntersectionObserver(entries => {
            const now = entries[entries.length - 1].intersectionRatio >= threshold;
            if (now === inside) return;
            inside = now;
            if (!inside) { if (!waiting.delete(on)) off?.(); return; }
            if (moving && speed >= CALM) waiting.add(on); else on();
        }, { threshold: [0, threshold] });
        observer.observe(element);
        return observer;
    };

    addEventListener('resize', schedule);
    addEventListener('load', () => { schedule(); requestAnimationFrame(() => requestAnimationFrame(open)); });
    addEventListener('pageshow', schedule);
    document.fonts?.ready.then(schedule);
    reduced.addEventListener('change', build);
    if ('ResizeObserver' in window) new ResizeObserver(schedule).observe(document.querySelector('main') || document.body);
    build();
})();
