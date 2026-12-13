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
    // pager.scene(). A firm stop always catches a swipe; the others let a strong
    // swipe pass. Reduced motion keeps ordinary scrolling.
    const root = document.documentElement;
    const header = document.querySelector('.site-header');
    if (!header) return;

    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
    const scenes = new Map();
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
        const limit = Math.max(root.scrollHeight - view, 0);
        const held = current >= 0 ? stops[current] : null;
        const count = stops.length;
        const list = [];
        const add = (y, panel, firm) => list.push({ y: clamp(Math.round(y), 0, limit), panel, firm });
        const walk = (element, bounds, first = true) => {
            if (!element.offsetParent) return;
            const start = topOf(element) - head;
            // The first stop of a section is firm, and so is anything marked firm.
            const firm = first || element.dataset.stop === 'firm';
            const scene = scenes.get(element);
            const offsets = scene?.provider();
            if (offsets) { offsets.forEach((offset, index) => add(start + offset, element, scene.firm || index === 0)); return; }
            if (element.dataset.stop === 'top') { add(0, element, true); return; }
            const height = element.offsetHeight;
            const centre = start - (room - height) / 2;
            // A part is centred on the screen, but never so far that the neighbouring section shows.
            if (height <= room + 8) { add(bounds && bounds[1] > bounds[0] ? clamp(centre, bounds[0], bounds[1]) : centre, element, firm); return; }
            const parts = [...element.querySelectorAll('[data-stop]')].filter(part => part.parentElement.closest('[data-stop]') === element);
            if (parts.length) { parts.forEach((part, index) => walk(part, bounds || [start, start + height - room], first && index === 0)); return; }
            // Taller than the screen with nothing inside to stop on: walk down it a screen at a time.
            const extra = Math.ceil((height - room) / (room * .8));
            for (let k = 0; k <= extra; k++) add(start + (height - room) * k / extra, element, firm && k === 0);
        };
        [...document.querySelectorAll('[data-stop]')].filter(element => !element.parentElement.closest('[data-stop]')).forEach(element => walk(element));
        const end = { y: limit, panel: document.querySelector('.footer') || document.body, firm: true };
        list.push(end);
        list.sort((a, b) => a.y - b.y);
        const kept = [];
        list.forEach(stop => { if (!kept.length || stop.y - kept[kept.length - 1].y >= room * .12) kept.push(stop); });
        if (kept[kept.length - 1] !== end) kept[kept.length - 1] = end;
        // The page opens at its very top, not a pixel below it.
        if (kept.length && kept[0].y < 3) kept[0].y = 0;
        stops = kept;
        marks.replaceChildren(...stops.map(stop => {
            const mark = document.createElement('span');
            mark.style.top = `${stop.y}px`;
            if (stop.firm) mark.className = 'is-firm';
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
        Object.assign(spring, { from, speed, start: now, at: from, moving: speed, rate: distance > room * 1.6 ? 9 : 16 });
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
        const index = nearest();
        if (Math.abs(scrollY - stops[index].y) <= 2) arrive(index);
        else if (!touching) launch(index);
    }

    // The wheel. A light touch is enough: the page follows the first few pixels of a turn one to one, and
    // as soon as the turn has gone a little way (a tenth of a mouse notch's worth, or a short brush of a
    // trackpad) the spring takes the page on to the next stop at the turn's own speed. The rest of that
    // turn (a trackpad keeps sending smaller and smaller ones after the fingers lift) is spent. The next
    // step needs only a short pause, or a fresh turn that is stronger than the tail of the last.
    let wheelAt = 0, wheelSize = 0, wheelSum = 0, wheelSpeed = 0, spentAt = 0, spent = false, quiet = 0;
    function follow(delta, now, gap) {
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
    addEventListener('wheel', event => {
        if (!pager.active || event.ctrlKey) return;
        if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
        event.preventDefault();
        const now = performance.now();
        const delta = event.deltaY * (event.deltaMode === 1 ? 32 : event.deltaMode === 2 ? innerHeight : 1);
        const size = Math.abs(delta);
        const gap = now - wheelAt;
        if (gap > 90 || (spent && now - spentAt > 160 && size > wheelSize * 1.2 + 3)) { spent = false; wheelSum = 0; wheelSpeed = 0; }
        wheelAt = now;
        wheelSize = size;
        if (spent || !delta) return;
        wheelSum = Math.sign(delta) === Math.sign(wheelSum) ? wheelSum + delta : delta;
        const direction = Math.sign(wheelSum);
        clearTimeout(quiet);
        if (mode === 'spring') {
            // A new turn while the page is still travelling: on to the stop after, from where the page is.
            if (Math.abs(wheelSum) < 4) return;
            spent = true;
            spentAt = now;
            step(direction);
            return;
        }
        follow(delta, now, gap);
        const next = stops[origin + direction];
        const far = next ? clamp(Math.abs(next.y - stops[origin].y) * .03, 10, 24) : Infinity;
        if (Math.abs(wheelSum) >= far) {
            spent = true;
            spentAt = now;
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
        const index = stops.findIndex(stop => stop.panel === goal || goal.contains(stop.panel) || stop.panel.contains(goal));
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

    addEventListener('touchstart', () => {
        touching = true;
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
        // With firm, every one of them catches a swipe; otherwise only the first does.
        scene(element, provider, firm = false) { scenes.set(element, { provider, firm }); schedule(); },
        refresh: schedule,
        get stops() { return stops.map(stop => ({ ...stop })); },
        // Travel to the step nearest a scroll position.
        reach(y) { if (stops.length) go(nearest(y)); },
        step,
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
