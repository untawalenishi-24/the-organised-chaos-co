(() => {
    'use strict';
    // Our approach as a process map. On desktop the section pins: the four tiles
    // settle into their notches, then a gold bead travels the line and each step
    // lights up as it is reached. On phones the map runs down the page and the
    // line fills with your reading position. Reduced motion shows every step lit.
    const section = document.querySelector('.process');
    if (!section) return;

    const header = document.querySelector('.site-header');
    const stage = section.querySelector('.process-stage');
    const map = section.querySelector('.process-map');
    const steps = [...section.querySelectorAll('.process-step')];
    const tiles = steps.map(step => step.querySelector('.process-tile'));
    const nodes = steps.map(step => step.querySelector('.process-node'));
    const wide = matchMedia('(min-width: 900px)');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
    const smooth = value => value * value * (3 - 2 * value);
    const lerp = (start, end, amount) => start + (end - start) * amount;
    const set = (element, property, value) => element.style.setProperty(property, value);

    // Where each tile starts before it settles into its notch: [x, y, turn].
    const scattered = [[-34, -60, -12], [28, 48, 10], [-22, -52, -8], [36, 40, 12]];
    let pinned = false;
    let pending = false;

    // Each icon keeps a faint copy of itself on the tile; the bright line is drawn over that ghost.
    section.querySelectorAll('.process-icon').forEach(icon => {
        const ns = 'http://www.w3.org/2000/svg';
        const ghost = document.createElementNS(ns, 'g');
        const ink = document.createElementNS(ns, 'g');
        ghost.setAttribute('class', 'icon-ghost');
        ink.setAttribute('class', 'icon-ink');
        [...icon.children].forEach(shape => { ghost.append(shape.cloneNode(true)); ink.append(shape); });
        icon.append(ghost, ink);
    });

    function measure() {
        section.classList.add('process-ready');
        // The line runs from the centre of the first notch to the centre of the last.
        const mapRect = map.getBoundingClientRect();
        const centres = nodes.map(node => {
            const rect = node.getBoundingClientRect();
            return wide.matches ? rect.left + rect.width / 2 - mapRect.left : rect.top + rect.height / 2 - mapRect.top;
        });
        set(map, '--track-start', `${centres[0].toFixed(1)}px`);
        set(map, '--track-length', `${(centres[centres.length - 1] - centres[0]).toFixed(1)}px`);

        section.classList.remove('is-pinned');
        const available = innerHeight - header.offsetHeight;
        pinned = wide.matches && !reduced.matches && stage.offsetHeight <= available - 8;
        section.classList.toggle('is-pinned', pinned);
        if (pinned) set(section, '--process-length', `${Math.round(stage.offsetHeight + innerHeight * 2.2)}px`);
        update();
    }

    function render(settled, travelled) {
        tiles.forEach((tile, index) => {
            const amount = settled[index];
            const [x, y, turn] = scattered[index];
            set(tile, '--tile-x', `${lerp(x, 0, amount).toFixed(2)}px`);
            set(tile, '--tile-y', `${lerp(y, 0, amount).toFixed(2)}px`);
            set(tile, '--tile-turn', `${lerp(turn, 0, amount).toFixed(2)}deg`);
        });
        set(map, '--process-fill', travelled.toFixed(4));
        const allSettled = settled.every(amount => amount > .98);
        steps.forEach((step, index) => {
            const reached = allSettled && travelled >= index / (steps.length - 1) - .001;
            if (step.classList.contains('is-reached') !== reached) step.classList.toggle('is-reached', reached);
        });
    }

    function update() {
        const all = steps.map(() => 1);
        if (reduced.matches) { render(all, 1); return; }
        if (pinned) {
            const rect = section.getBoundingClientRect();
            const travel = Math.max(section.offsetHeight - stage.offsetHeight, 1);
            const progress = clamp((header.offsetHeight - rect.top) / travel);
            // First third: the tiles settle one after another. Then the bead travels.
            const settled = steps.map((_, index) => smooth(clamp((progress - index * .05) / .2)));
            render(settled, smooth(clamp((progress - .36) / .56)));
            return;
        }
        // Not pinned: the line follows your reading position through the map.
        const rect = map.getBoundingClientRect();
        render(all, clamp((innerHeight * .62 - rect.top) / Math.max(rect.height, 1)));
    }

    function schedule() {
        if (pending) return;
        pending = true;
        requestAnimationFrame(() => { pending = false; update(); });
    }

    addEventListener('scroll', schedule, { passive: true });
    addEventListener('resize', measure);
    addEventListener('load', measure);
    document.fonts?.ready.then(measure);
    wide.addEventListener('change', measure);
    reduced.addEventListener('change', measure);
    measure();
})();
