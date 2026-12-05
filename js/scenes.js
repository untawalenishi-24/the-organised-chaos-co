(() => {
    'use strict';
    // Scroll scenes for "What we do" (the folio) and "Our approach" (the dial).
    //
    // Each scene has a reel of items that card through beside the heading, a
    // numbered rail, and a visual. When the scene fits the screen it pins while
    // you scroll through it; otherwise (short screens, reduced motion) the rail
    // works as tabs. Without JavaScript every item is simply listed.
    const header = document.querySelector('.site-header');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
    const smooth = value => value * value * (3 - 2 * value);
    const set = (element, property, value) => element.style.setProperty(property, value);

    const scenes = [...document.querySelectorAll('.scene')].map(section => ({
        section,
        stage: section.querySelector('.scene-stage'),
        reel: section.querySelector('.scene-reel'),
        items: [...section.querySelectorAll('.reel-item')],
        steps: [...section.querySelectorAll('.scene-step')],
        shots: [...section.querySelectorAll('.folio-shot')],
        badgeIcons: [...section.querySelectorAll('.scene-badge .scene-icon')],
        wheel: section.querySelector('.dial-wheel'),
        medallions: [...section.querySelectorAll('.dial-medallion')],
        photos: [...section.querySelectorAll('.dial-photo img')],
        pinned: false,
        position: 0,
        active: -1,
    }));
    if (!scenes.length) return;

    // Each item holds still for a moment before the next one moves in.
    function settle(progress, count) {
        const position = progress * (count - 1);
        const whole = Math.floor(position);
        return Math.min(count - 1, whole + smooth(clamp((position - whole - .18) / .64)));
    }

    function render(scene) {
        const { position } = scene;
        const count = scene.items.length;
        scene.items.forEach((item, index) => {
            const offset = index - position;
            set(item, '--reel-y', `${(offset * 64).toFixed(2)}px`);
            // Fade out before the halfway point so two items never overlap.
            set(item, '--reel-o', clamp(1 - Math.abs(offset) * 2.4).toFixed(3));
            item.inert = Math.abs(offset) > .5;
        });
        scene.shots.forEach((shot, index) => {
            const offset = index - position;
            set(shot, '--shot-y', `${(clamp(offset, -1, 1) * 100).toFixed(3)}%`);
            set(shot, '--shot-drift', `${(clamp(offset, -1, 1) * -14).toFixed(3)}%`);
        });
        scene.photos.forEach((photo, index) => set(photo, '--photo-o', clamp(1 - Math.abs(index - position) * 1.6).toFixed(3)));
        if (scene.wheel) set(scene.wheel, '--wheel-turn', `${(-position * 90).toFixed(3)}deg`);

        const active = Math.round(position);
        if (active !== scene.active) {
            scene.active = active;
            scene.steps.forEach((step, index) => {
                if (index === active) step.setAttribute('aria-current', 'step');
                else step.removeAttribute('aria-current');
            });
            scene.badgeIcons.forEach((icon, index) => icon.classList.toggle('is-active', index === active));
            scene.medallions.forEach((medallion, index) => medallion.classList.toggle('is-active', index === active));
        }
        set(scene.section, '--scene-fill', (position / (count - 1)).toFixed(3));
    }

    function measure() {
        const available = innerHeight - header.offsetHeight;
        scenes.forEach(scene => {
            scene.section.classList.add('scene-ready');
            const tallest = Math.max(...scene.items.map(item => item.scrollHeight));
            set(scene.reel, '--reel-h', `${tallest}px`);
            scene.section.classList.remove('is-pinned');
            const fits = !reduced.matches && scene.stage.offsetHeight <= available - 8;
            scene.pinned = fits;
            scene.section.classList.toggle('is-pinned', fits);
            // Give each item roughly three quarters of a screen of scrolling.
            if (fits) set(scene.section, '--scene-length', `${Math.round(scene.stage.offsetHeight + (scene.items.length - 1) * innerHeight * .75)}px`);
        });
        update();
    }

    function update() {
        const headerHeight = header.offsetHeight;
        scenes.forEach(scene => {
            if (!scene.pinned) { render(scene); return; }
            const rect = scene.section.getBoundingClientRect();
            const travel = Math.max(scene.section.offsetHeight - scene.stage.offsetHeight, 1);
            scene.position = settle(clamp((headerHeight - rect.top) / travel), scene.items.length);
            render(scene);
        });
    }

    let pending = false;
    function schedule() {
        if (pending) return;
        pending = true;
        requestAnimationFrame(() => { pending = false; update(); });
    }

    // The rail jumps straight to an item: by scrolling when pinned, directly otherwise.
    scenes.forEach(scene => {
        scene.steps.forEach((step, index) => step.addEventListener('click', () => {
            if (scene.pinned) {
                const top = scene.section.getBoundingClientRect().top + scrollY - header.offsetHeight;
                const travel = scene.section.offsetHeight - scene.stage.offsetHeight;
                // Each item rests around its own fraction of the scroll.
                scrollTo({ top: top + travel * index / (scene.items.length - 1), behavior: reduced.matches ? 'instant' : 'smooth' });
            } else {
                scene.position = index;
                render(scene);
            }
        }));
        scene.stage.addEventListener('keydown', event => {
            if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
            const next = clamp(scene.active + (event.key === 'ArrowRight' ? 1 : -1), 0, scene.items.length - 1);
            scene.steps[next]?.click();
            scene.steps[next]?.focus();
        });
    });

    addEventListener('scroll', schedule, { passive: true });
    addEventListener('resize', measure);
    addEventListener('load', measure);
    document.fonts?.ready.then(measure);
    reduced.addEventListener('change', measure);
    measure();
})();
