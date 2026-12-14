(() => {
    'use strict';
    // The page moves one step at a time, and the gesture leads it. Every screen,
    // and every beat inside a pinned scene, is a stop; the page never rests in
    // between. A wheel or trackpad moves the page with the very first turn, one
    // to one, and once the turn is clearly going somewhere a spring carries the
    // page on to the next stop at the speed the hand gave it. A finger is
    // carried by the browser's own scrolling and snapping, on the same stops.
    // The scroll position stays the real one, so everything that answers
    // scrolling (the pinned scenes, the photographs) plays as the page travels.
    // A stop is any element marked data-stop. One that is taller than the screen
    // hands over to the data-stop elements inside it, so a section is one step on
    // a desktop and several on a phone. A pinned scene gives its own stops with
    // pager.scene(). A light touch moves one stop; a strong swipe passes several.
    // Reduced motion keeps ordinary scrolling.
    const root = document.documentElement;
    const header = document.querySelector('.site-header');
    if (!header) return;

    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
    const scenes = new Map();
    const footer = document.querySelector('.footer');
    const last = document.querySelector('main > section:last-of-type');
    const marks = document.createElement('div');
    const probe = document.createElement('div');
    marks.className = 'pager-marks';
    probe.className = 'pager-probe';
    marks.setAttribute('aria-hidden', 'true');
    probe.setAttribute('aria-hidden', 'true');
    document.body.append(marks, probe);

    let stops = [];
    let current = -1;
    let target = -1;
    let pending = false;
    let idle = 0;
    let touching = false;
    let room = 0;

    // The page under this script's hand: following a wheel turn, or on the spring to a stop.
    let mode = 'rest';
    let frame = 0;
    let place = 0;
    let origin = 0;
    const spring = { from: 0, speed: 0, start: 0, rate: 16, at: 0, moving: 0 };

    // Where an element sits on the page, from its layout: transforms in play do not move it.
    const topOf = element => {
        let y = 0;
        for (let node = element; node; node = node.offsetParent) y += node.offsetTop;
        return y;
    };
    const nearest = (y = scrollY) => stops.reduce((best, stop, index) => (Math.abs(stop.y - y) < Math.abs(stops[best].y - y) ? index : best), 0);
    // The same, among the stops a finger has left open.
    const landing = () => stops.reduce((best, stop, index) => (allowed(index) && (best < 0 || Math.abs(stop.y - scrollY) < Math.abs(stops[best].y - scrollY)) ? index : best), -1);
    const tell = (name, index) => document.dispatchEvent(new CustomEvent(name, { detail: { index, panel: stops[index]?.panel } }));

    function arrive(index) {
        if (current === index) return;
        if (current >= 0) tell('pager:leave', current);
        current = index;
        tell('pager:arrive', index);
    }
    function leave() {
        if (current < 0) return;
        tell('pager:leave', current);
        current = -1;
    }

    function build() {
        pending = false;
        const on = !reduced.matches;
        root.classList.toggle('is-paged', on);
        pager.active = on;
        if (!on) {
            if (frame) cancelAnimationFrame(frame);
            frame = 0;
            mode = 'rest';
            stops = [];
            current = -1;
            marks.replaceChildren();
            root.classList.remove('is-gliding');
            return;
        }
        // The screen without the browser's own bars, so the stops hold still when those bars come and go.
        const view = probe.offsetHeight || innerHeight;
        const head = header.offsetHeight;
        room = view - head;
        const closing = !!last && !!footer && last.firstElementChild.offsetHeight + 32 + footer.offsetHeight <= room;
        last?.classList.toggle('is-closing', closing);
        if (closing) root.style.setProperty('--footer-height', `${footer.offsetHeight}px`);
        const limit = Math.max(root.scrollHeight - view, 0);
        const held = current >= 0 ? stops[current] : null;
        const count = stops.length;
        const list = [];
        const add = (y, panel, parts = [panel]) => list.push({ y: clamp(Math.round(y), 0, limit), panel, parts });
        const walk = (element, bounds) => {
            if (!element.offsetParent) return;
            const start = topOf(element) - head;
            const offsets = scenes.get(element)?.();
            if (offsets) { offsets.forEach(offset => add(start + offset, element)); return; }
            if (element.dataset.stop === 'top') { add(0, element); return; }
            const height = element.offsetHeight;
            const centre = start - (room - height) / 2;
            // A part is centred on the screen, but never so far that the neighbouring section shows.
            if (height <= room + 8) { add(bounds && bounds[1] > bounds[0] ? clamp(centre, bounds[0], bounds[1]) : centre, element); return; }
            const parts = [...element.querySelectorAll('[data-stop]')].filter(part => part.parentElement.closest('[data-stop]') === element);
            if (parts.length) { gather(parts, bounds || [start, start + height - room]); return; }
            // Taller than the screen with nothing inside to stop on: walk down it a screen at a time.
            const extra = Math.ceil((height - room) / (room * .8));
            for (let k = 0; k <= extra; k++) add(start + (height - room) * k / extra, element);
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
                    if (group && !scenes.has(part) && Math.max(group.bottom, bottom) - group.top <= room - 16) {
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
        marks.replaceChildren(...stops.map(stop => {
            const mark = document.createElement('span');
            mark.style.top = `${stop.y}px`;
            return mark;
        }));

        if (mode !== 'rest') { target = clamp(target, 0, stops.length - 1); origin = clamp(origin, 0, stops.length - 1); return; }
        if (held) {
            // Stay on the same step when the layout changes under it.
            let index = stops.length === count ? current : stops.findIndex(stop => stop.panel === held.panel);
            if (index < 0) index = nearest();
            current = index;
            if (Math.abs(scrollY - stops[index].y) > 1) scrollTo(0, stops[index].y);
            return;
        }
        settle();
    }
    function schedule() {
        if (pending) return;
        pending = true;
        requestAnimationFrame(build);
    }

    // The spring: critically damped, so it starts at once, keeps the speed it is given and lands without a bounce.
    function hold(on) {
        root.classList.toggle('is-gliding', on);
    }
    function tick(now) {
        frame = 0;
        if (mode !== 'spring') return;
        const goal = stops[target].y;
        const t = Math.max(now - spring.start, 0) / 1000;
        const decay = Math.exp(-spring.rate * t);
        const gap = spring.from - goal;
        const push = spring.speed + spring.rate * gap;
        spring.at = goal + (gap + push * t) * decay;
        spring.moving = (push - spring.rate * (gap + push * t)) * decay;
        if (Math.abs(spring.at - goal) < .5 && Math.abs(spring.moving) < 12) {
            scrollTo(0, goal);
            mode = 'rest';
            head(0);
            hold(false);
            arrive(target);
            return;
        }
        scrollTo(0, spring.at);
        frame = requestAnimationFrame(tick);
    }
    // Send the page to a stop from wherever it is, at the speed it has (pixels a second).
    function launch(index, speed = 0) {
        if (!pager.active || !stops.length) return;
        index = clamp(index, 0, stops.length - 1);
        const now = performance.now();
        const from = mode === 'spring' ? spring.at : mode === 'track' ? place : scrollY;
        if (mode === 'spring') speed += spring.moving;
        const distance = Math.abs(stops[index].y - from);
        if (mode === 'rest' && distance < 1) { arrive(index); return; }
        leave();
        target = index;
        mode = 'spring';
        // A long way (a link across the page) takes a slower spring than a single step.
        Object.assign(spring, { from, speed, start: now, at: from, moving: speed, rate: distance > room * 3.2 ? 9 : distance > room * 1.6 ? 13 : 17 });
        hold(true);
        if (!frame) frame = requestAnimationFrame(tick);
    }
    const go = index => launch(index);
    function step(direction) {
        if (!stops.length) return;
        let index;
        if (mode === 'spring') index = target + direction;
        else if (mode === 'track') index = origin + direction;
        else if (current >= 0) index = current + direction;
        else if (direction > 0) index = stops.findIndex(stop => stop.y > scrollY + 2);
        else index = stops.length - 1 - [...stops].reverse().findIndex(stop => stop.y < scrollY - 2);
        if (index < 0 || index >= stops.length) return;
        launch(index);
    }
    // Scrolling that came from somewhere else (a finger, a focus move) has stopped: name the step, or travel to the nearest.
    function settle() {
        if (!pager.active || mode !== 'rest' || !stops.length) return;
        if (touching) return;
        const index = Math.max(landing(), 0);
        if (Math.abs(scrollY - stops[index].y) <= 2) { head(0); arrive(index); }
        else launch(index);
    }

    // The wheel. A light touch is enough: the page follows the first few pixels of a turn one to one, and
    // as soon as the turn has gone a little way (a tenth of a mouse notch's worth, or a short brush of a
    // trackpad) the spring takes the page on to the next stop at the turn's own speed. The turn is not
    // over then: what is left of it, the push a trackpad keeps sending included, still counts, and every
    // further stretch of it moves the goal one stop on while the page is under way. So a brush is one
    // step and a strong swipe, or a wheel that keeps turning, travels as far as it was sent.
    const FURTHER = 1000, AGAIN = 700, NOTCHES = 400;
    let wheelAt = 0, wheelSize = 0, wheelSum = 0, wheelSpeed = 0, sentAt = 0, sent = false, owed = 0, fading = 0, quiet = 0;
    function follow(delta, gap) {
        if (mode === 'rest') {
            origin = current >= 0 ? current : nearest();
            place = scrollY;
            mode = 'track';
            leave();
            hold(true);
        }
        // A mouse wheel turns in big notches: the page takes the first part of one at once and the spring does the rest.
        const moved = clamp(delta, -48, 48);
        const low = stops[Math.max(origin - 1, 0)].y, high = stops[Math.min(origin + 1, stops.length - 1)].y;
        place = clamp(place + moved, low, high);
        scrollTo(0, place);
        const pace = moved / clamp(gap, 8, 40) * 1000;
        wheelSpeed = wheelSpeed ? wheelSpeed * .5 + pace * .5 : pace;
    }
    function release() {
        // The turn stopped short of a step: back to where it began.
        if (mode === 'track') launch(origin, 0);
    }
    function send(now, far) {
        sent = true;
        sentAt = now;
        wheelSum = 0;
        owed = far;
    }
    addEventListener('wheel', event => {
        if (!pager.active || event.ctrlKey) return;
        if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
        event.preventDefault();
        // The moment the turn was made, not the moment the page got round to it.
        const now = event.timeStamp || performance.now();
        const delta = event.deltaY * (event.deltaMode === 1 ? 32 : event.deltaMode === 2 ? innerHeight : 1);
        const size = Math.abs(delta);
        if (!size) return;
        const gap = now - wheelAt;
        const notched = event.deltaMode === 1 || (size >= 50 && Math.abs(event.wheelDeltaY || 0) % 120 === 0);
        const turned = wheelSum && Math.sign(delta) !== Math.sign(wheelSum);
        // A new turn: after a short pause, the other way, or clearly stronger than the tail of the last.
        if (gap > 80 || turned || (sent && now - sentAt > 140 && size > wheelSize * 1.2 + 3 && size < 40)) { sent = false; wheelSum = 0; wheelSpeed = 0; fading = 0; }
        fading = size < wheelSize ? fading + 1 : size > wheelSize ? 0 : fading;
        wheelAt = now;
        wheelSize = size;
        wheelSum += delta;
        const direction = Math.sign(delta);
        const gone = Math.abs(wheelSum);
        clearTimeout(quiet);
        if (sent) {
            // The same turn, still going. The last breath of a push is let go, so the page never sets off late.
            if (gone < (notched ? NOTCHES : owed) || (fading > 8 && size < 16)) return;
            send(now, AGAIN);
            step(direction);
            return;
        }
        if (mode === 'spring') {
            // A new turn while the page is still travelling: on to the stop after, from where the page is.
            if (gone < 4) return;
            send(now, FURTHER);
            step(direction);
            return;
        }
        follow(delta, gap);
        const next = stops[origin + direction];
        const far = next ? clamp(Math.abs(next.y - stops[origin].y) * .03, 10, 24) : Infinity;
        if (gone >= far) {
            send(now, FURTHER);
            // Never slower than a gentle push, so a slow turn still arrives promptly.
            launch(origin + direction, direction * Math.max(Math.abs(wheelSpeed), 900));
            return;
        }
        quiet = setTimeout(release, 160);
    }, { passive: false });

    document.addEventListener('keydown', event => {
        if (!pager.active || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
        const from = event.target instanceof Element ? event.target : document.body;
        if (from.closest('input, textarea, select, [contenteditable]')) return;
        const onControl = from.closest('a, button, summary');
        const key = event.key;
        let direction = 0;
        if (key === 'ArrowDown' || key === 'PageDown' || (key === ' ' && !event.shiftKey && !onControl)) direction = 1;
        else if (key === 'ArrowUp' || key === 'PageUp' || (key === ' ' && event.shiftKey && !onControl)) direction = -1;
        else if (key === 'Home') { event.preventDefault(); go(0); return; }
        else if (key === 'End') { event.preventDefault(); go(stops.length - 1); return; }
        if (!direction) return;
        event.preventDefault();
        step(direction);
    });

    // The step an element lives on. Inside a pinned scene with one step per part, that is the part's own step.
    function find(goal) {
        let index = stops.findIndex(stop => stop.parts.some(part => goal.contains(part) || part.contains(goal)));
        if (index < 0) index = nearest(clamp(topOf(goal) - header.offsetHeight, 0, stops[stops.length - 1].y));
        if (index < 0) return index;
        const panel = stops[index].panel;
        const parts = [...panel.querySelectorAll('[data-stop]')];
        const part = parts.findIndex(element => element === goal || element.contains(goal));
        return part > 0 && stops.filter(stop => stop.panel === panel).length === parts.length ? index + part : index;
    }
    // Arriving from another page at a section: open there, without travelling.
    function open() {
        const goal = location.hash.length > 1 && document.getElementById(location.hash.slice(1));
        if (!goal || !pager.active) return;
        build();
        const index = find(goal);
        if (index < 0) return;
        mode = 'rest';
        leave();
        scrollTo(0, stops[index].y);
        arrive(index);
    }

    // A link to a section travels to that section's first step.
    document.addEventListener('click', event => {
        if (!pager.active || event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        const link = event.target instanceof Element && event.target.closest('a[href^="#"]');
        if (!link || link.classList.contains('skip-link') || link.hash.length < 2) return;
        const goal = document.getElementById(link.hash.slice(1));
        if (!goal) return;
        const index = find(goal);
        if (index < 0) return;
        event.preventDefault();
        history.pushState(null, '', link.hash);
        go(index);
    });

    // A finger. The browser carries the page and snaps it, but only to stops on the side the finger is
    // heading for: the stops behind it are switched off until the page is at rest. So a small stroke goes
    // on to the next stop instead of being pulled back, and a strong one lands wherever its push ends.
    const STROKE = 24;
    let fingerY = 0, fingerAt = 0, heading = 0;
    const allowed = index => !marks.children[index]?.classList.contains('is-off');
    function head(direction) {
        if (direction === heading) return;
        heading = direction;
        const ahead = stops.some(stop => (stop.y - fingerAt) * direction > 2);
        [...marks.children].forEach((mark, index) => mark.classList.toggle('is-off', direction !== 0 && ahead && (stops[index].y - fingerAt) * direction <= 2));
    }
    addEventListener('touchmove', event => {
        if (!pager.active || event.touches.length !== 1) return;
        const moved = fingerY - event.touches[0].clientY;
        head(Math.abs(moved) < STROKE ? 0 : Math.sign(moved));
    }, { passive: true });
    addEventListener('touchstart', event => {
        touching = true;
        if (event.touches.length === 1) { head(0); fingerY = event.touches[0].clientY; fingerAt = current >= 0 ? stops[current].y : scrollY; }
        // A finger takes the page from the spring.
        if (mode === 'rest') return;
        if (frame) cancelAnimationFrame(frame);
        frame = 0;
        mode = 'rest';
        hold(false);
    }, { passive: true });
    const lift = () => { touching = false; clearTimeout(idle); idle = setTimeout(settle, 160); };
    addEventListener('touchend', lift, { passive: true });
    addEventListener('touchcancel', lift, { passive: true });
    addEventListener('scroll', () => {
        if (!pager.active) return;
        if (current >= 0 && Math.abs(scrollY - stops[current].y) > 4) leave();
        if (mode !== 'rest') return;
        clearTimeout(idle);
        idle = setTimeout(settle, 140);
    }, { passive: true });

    const pager = window.pager = {
        active: false,
        // A pinned scene's own stops: provider() returns distances, in pixels, from where the scene pins, or null when it is not pinned.
        scene(element, provider) { scenes.set(element, provider); schedule(); },
        refresh: schedule,
        get stops() { return stops.map(stop => ({ ...stop })); },
        // Travel to the step nearest a scroll position.
        reach(y) { if (stops.length) go(nearest(y)); },
        step,
        // Travel to the step an element lives on.
        show(element) { const index = pager.active && stops.length ? find(element) : -1; if (index >= 0) go(index); return index >= 0; },
    };

    let width = innerWidth;
    let small = probe.offsetHeight;
    addEventListener('resize', () => {
        // A phone's bars sliding away change the height alone; the stops are measured without them.
        if (innerWidth === width && probe.offsetHeight === small) return;
        width = innerWidth;
        small = probe.offsetHeight;
        schedule();
    });
    addEventListener('load', () => { schedule(); requestAnimationFrame(() => requestAnimationFrame(open)); });
    addEventListener('pageshow', schedule);
    document.fonts?.ready.then(schedule);
    reduced.addEventListener('change', build);
    if ('ResizeObserver' in window) new ResizeObserver(schedule).observe(document.querySelector('main') || document.body);
    build();
})();
