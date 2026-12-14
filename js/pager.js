(() => {
    'use strict';
    // The page scrolls the way every page does: the browser moves it, exactly as
    // far and as fast as the hand asks, and it is never pulled back. This script
    // only knows where the page's screens are (any element marked data-stop), so that
    //   a link or the menu travels to a whole screen, centred under the header;
    //   a wheel or trackpad that stops just short of a screen is eased over the last
    //     small stretch, always onwards in the direction it was already going;
    //   drawings start as their part of the page arrives, sooner and quicker when it is passing fast.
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
    const AHEAD = 120;      // milliseconds: a drawing starts this long before a passing page brings it into view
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
        watched.forEach(place);
        glance();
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

    // What plays as it comes into view. Places are measured when the layout changes, never while scrolling.
    const watched = [];
    const place = item => { item.top = topOf(item.element); item.height = item.element.offsetHeight; };
    let speed = 0, way = 0, before = scrollY, beforeAt = performance.now(), quiet = 0, wheeled = false, goal = null, looking = false;
    function look() {
        looking = false;
        const view = innerHeight, head = header.offsetHeight, y = scrollY;
        // Where the page will be by the time the drawing has got going.
        const lead = Math.min(speed * AHEAD, view * .3) * way;
        const ready = [];
        watched.forEach(item => {
            if (!item.height) return;
            const top = item.top - y, bottom = top + item.height, shown = Math.min(item.height * item.part, view * .25);
            if (item.on) {
                if (bottom < -40 || top > view + Math.max(lead, 0) + 40) { item.on = false; item.leave?.(); }
                return;
            }
            const ahead = Math.max(lead, 0), behind = Math.min(lead, 0);
            if (top > view - shown + ahead || bottom < head + shown + behind) return;
            // On the way to a link's section, what lies between is passed over and keeps its turn.
            if (goal !== null && (item.top > goal + view - shown || item.top + item.height < goal + head + shown)) return;
            item.on = true;
            ready.push(item);
        });
        if (!ready.length) return;
        // How long each will be in view at this speed; what plays is made to fit, so that it is done while it can be seen.
        ready.forEach(item => {
            const time = goal === null && speed > .05 ? (view - head + item.height) / speed : Infinity;
            const pace = Math.max(.32, Math.min(.85, time * .55 / 1000));
            item.element.style.setProperty('--pace', pace.toFixed(2));
            item.start(pace, time);
        });
    }
    const glance = () => { if (!looking) { looking = true; requestAnimationFrame(look); } };
    // Calls start(pace, time in view) as an element comes into view and leave() once it has gone; part is how much of it must show.
    window.whenSeen = (element, part, start, leave) => {
        const item = { element, part, start, leave, on: false };
        place(item);
        watched.push(item);
        glance();
    };

    function rest() {
        speed = 0;
        goal = null;
        glance();
        if (!wheeled || !pager.active) return;
        wheeled = false;
        const next = way > 0 ? stops.find(stop => stop.y > scrollY + 5) : [...stops].reverse().find(stop => stop.y < scrollY - 5);
        if (next && Math.abs(next.y - scrollY) <= room * EASE) scrollTo({ top: next.y, behavior: 'smooth' });
    }
    addEventListener('wheel', event => { if (!event.ctrlKey) { wheeled = true; goal = null; } }, { passive: true });
    addEventListener('touchstart', () => { wheeled = false; goal = null; }, { passive: true });
    addEventListener('scroll', () => {
        const now = performance.now(), y = scrollY, gap = now - beforeAt;
        if (y !== before) {
            const turned = Math.sign(y - before) !== way;
            way = Math.sign(y - before);
            // Even out single frames; the first movement after a rest says nothing about the pace yet.
            const step = gap > 100 ? 0 : Math.abs(y - before) / Math.max(gap, 8);
            speed = turned ? step : speed * .7 + step * .3;
        }
        before = y;
        beforeAt = now;
        glance();
        clearTimeout(quiet);
        quiet = setTimeout(rest, QUIET);
    }, { passive: true });

    // The stop an element lives on.
    function find(aim) {
        const index = stops.findIndex(stop => stop.parts.some(part => aim.contains(part) || part.contains(aim)));
        return index < 0 && stops.length ? nearest(clamp(topOf(aim) - header.offsetHeight, 0, stops[stops.length - 1].y)) : index;
    }
    function travel(index, behavior = 'smooth') {
        if (!stops[index]) return false;
        wheeled = false;
        goal = stops[index].y;
        scrollTo({ top: goal, behavior });
        return true;
    }

    // To the screen a thing lives on; or, where that screen would leave it low down or cut off, to the thing itself.
    function visit(aim, behavior) {
        const index = find(aim);
        if (!stops[index]) return false;
        const head = header.offsetHeight, top = topOf(aim) - head, height = aim.offsetHeight, from = top - stops[index].y;
        if (from < room * .45 && (from + height <= room + 8 || from < 8)) return travel(index, behavior);
        wheeled = false;
        goal = Math.max(height < room ? top - (room - height) / 2 : top, 0);
        scrollTo({ top: goal, behavior: behavior || 'smooth' });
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
    addEventListener('resize', schedule);
    addEventListener('load', () => { schedule(); requestAnimationFrame(() => requestAnimationFrame(open)); });
    addEventListener('pageshow', schedule);
    document.fonts?.ready.then(schedule);
    reduced.addEventListener('change', build);
    if ('ResizeObserver' in window) new ResizeObserver(schedule).observe(document.querySelector('main') || document.body);
    build();
})();
