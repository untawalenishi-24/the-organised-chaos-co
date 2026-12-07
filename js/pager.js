(() => {
    'use strict';
    // The page moves one step at a time. Every screen, and every beat inside a
    // pinned scene, is a stop: a turn of the wheel, a key or a swipe travels to
    // the next one, and the page never rests in between. A wheel or a key is
    // carried by a glide drawn here; a finger is carried by the browser's own
    // scroll snapping, on the same stops. The scroll position stays the real
    // one, so everything that answers scrolling (the pinned scenes, the
    // photographs) plays as the page travels.
    // A stop is any element marked data-stop. One that is taller than the screen
    // hands over to the data-stop elements inside it, so a section is one step on
    // a desktop and several on a phone. A pinned scene gives its own stops with
    // pager.scene(). Reduced motion keeps ordinary scrolling.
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
    let glide = null;
    let frame = 0;
    let pending = false;
    let idle = 0;
    let touching = false;
    let room = 0;

    // A CSS cubic-bezier, as a function of progress.
    function bezier(x1, y1, x2, y2) {
        const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
        const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
        const sampleX = t => ((ax * t + bx) * t + cx) * t;
        const slopeX = t => (3 * ax * t + 2 * bx) * t + cx;
        return x => {
            let t = x;
            for (let pass = 0; pass < 8; pass++) {
                const slope = slopeX(t);
                if (Math.abs(slope) < 1e-6) break;
                t -= (sampleX(t) - x) / slope;
            }
            t = clamp(t);
            return ((ay * t + by) * t + cy) * t;
        };
    }
    // A step answers at once and lands softly: it is quick off the mark, with no slow wind-up. A step taken mid-flight is already moving.
    const fromRest = bezier(.3, .6, .16, 1);
    const inFlight = t => 1 - (1 - t) ** 3;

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
            glide = null;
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
        const add = (y, panel) => list.push({ y: clamp(Math.round(y), 0, limit), panel });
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
            if (parts.length) { parts.forEach(part => walk(part, bounds || [start, start + height - room])); return; }
            // Taller than the screen with nothing inside to stop on: walk down it a screen at a time.
            const extra = Math.ceil((height - room) / (room * .8));
            for (let k = 0; k <= extra; k++) add(start + (height - room) * k / extra, element);
        };
        [...document.querySelectorAll('[data-stop]')].filter(element => !element.parentElement.closest('[data-stop]')).forEach(element => walk(element));
        const end = { y: limit, panel: document.querySelector('.footer') || document.body };
        list.push(end);
        list.sort((a, b) => a.y - b.y);
        const kept = [];
        list.forEach(stop => { if (!kept.length || stop.y - kept[kept.length - 1].y >= room * .12) kept.push(stop); });
        if (kept[kept.length - 1] !== end) kept[kept.length - 1] = end;
        stops = kept;
        marks.replaceChildren(...stops.map(stop => {
            const mark = document.createElement('span');
            mark.style.top = `${stop.y}px`;
            return mark;
        }));

        if (glide) { target = clamp(target, 0, stops.length - 1); glide.to = stops[target].y; return; }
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

    function tick(now) {
        frame = 0;
        if (!glide) return;
        const progress = clamp((now - glide.start) / glide.duration);
        scrollTo(0, glide.from + (glide.to - glide.from) * glide.ease(progress));
        if (progress < 1) { frame = requestAnimationFrame(tick); return; }
        glide = null;
        root.classList.remove('is-gliding');
        arrive(target);
    }
    function go(index) {
        if (!pager.active || !stops.length) return;
        index = clamp(index, 0, stops.length - 1);
        const from = scrollY, to = stops[index].y, distance = Math.abs(to - from);
        if (distance < 1 && !glide) { arrive(index); return; }
        leave();
        target = index;
        glide = { from, to, start: performance.now(), duration: clamp(380 + distance / Math.max(room, 1) * 240, 460, 900), ease: glide ? inFlight : fromRest };
        root.classList.add('is-gliding');
        if (!frame) frame = requestAnimationFrame(tick);
    }
    function step(direction) {
        if (!stops.length) return;
        let index;
        if (glide) index = target + direction;
        else if (current >= 0) index = current + direction;
        else if (direction > 0) index = stops.findIndex(stop => stop.y > scrollY + 2);
        else index = stops.length - 1 - [...stops].reverse().findIndex(stop => stop.y < scrollY - 2);
        if (index < 0 || index >= stops.length) return;
        go(index);
    }
    // Scrolling that came from somewhere else (a finger, a focus move) has stopped: name the step, or travel to the nearest.
    function settle() {
        if (!pager.active || glide || !stops.length) return;
        const index = nearest();
        if (Math.abs(scrollY - stops[index].y) <= 2) arrive(index);
        else if (!touching) go(index);
    }

    // A trackpad keeps sending smaller and smaller turns after the fingers lift. One gesture is one step:
    // the next step waits for a pause, or for the turns to grow again.
    let wheelAt = 0, wheelSize = 0, wheelSum = 0, steppedAt = 0, armed = true;
    addEventListener('wheel', event => {
        if (!pager.active || event.ctrlKey) return;
        if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
        event.preventDefault();
        const now = performance.now();
        const delta = event.deltaY * (event.deltaMode === 1 ? 32 : event.deltaMode === 2 ? innerHeight : 1);
        const size = Math.abs(delta);
        if (now - wheelAt > 140) { armed = true; wheelSum = 0; }
        else if (now - steppedAt > 260 && size > wheelSize * 1.35 + 6) armed = true;
        wheelAt = now;
        wheelSize = size;
        if (!armed) return;
        wheelSum = Math.sign(delta) === Math.sign(wheelSum) ? wheelSum + delta : delta;
        if (Math.abs(wheelSum) < 10) return;
        armed = false;
        steppedAt = now;
        const direction = Math.sign(wheelSum);
        wheelSum = 0;
        step(direction);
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

    // A link to a section travels to that section's first step.
    document.addEventListener('click', event => {
        if (!pager.active || event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        const link = event.target instanceof Element && event.target.closest('a[href^="#"]');
        if (!link || link.classList.contains('skip-link') || link.hash.length < 2) return;
        const goal = document.getElementById(link.hash.slice(1));
        if (!goal) return;
        const index = stops.findIndex(stop => stop.panel === goal || goal.contains(stop.panel) || stop.panel.contains(goal));
        if (index < 0) return;
        event.preventDefault();
        history.pushState(null, '', link.hash);
        go(index);
    });

    addEventListener('touchstart', () => { touching = true; }, { passive: true });
    const lift = () => { touching = false; clearTimeout(idle); idle = setTimeout(settle, 160); };
    addEventListener('touchend', lift, { passive: true });
    addEventListener('touchcancel', lift, { passive: true });
    addEventListener('scroll', () => {
        if (!pager.active) return;
        if (current >= 0 && Math.abs(scrollY - stops[current].y) > 4) leave();
        if (glide) return;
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
    addEventListener('load', schedule);
    addEventListener('pageshow', schedule);
    document.fonts?.ready.then(schedule);
    reduced.addEventListener('change', build);
    if ('ResizeObserver' in window) new ResizeObserver(schedule).observe(document.querySelector('main') || document.body);
    build();
})();
