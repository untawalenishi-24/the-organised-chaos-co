(() => {
    'use strict';
    // The section list: always at the side, it names every section and lights the
    // one you are in. Its links are ordinary section links, so the pager carries
    // the page to a section's first step; without the pager the browser scrolls.
    const rail = document.querySelector('.section-rail');
    if (!rail) return;

    const items = [...rail.querySelectorAll('a[data-rail]')].map(link => ({
        link,
        parts: link.dataset.rail.split(' ').map(selector => document.querySelector(selector)).filter(Boolean),
    })).filter(item => item.parts.length);
    let pending = false;
    let active = null;

    // You are in the last section whose top has reached the middle of the screen.
    function update() {
        pending = false;
        const middle = innerHeight / 2;
        let now = items[0];
        items.forEach(item => { if (item.parts[0].getBoundingClientRect().top <= middle) now = item; });
        if (now === active) return;
        active?.link.removeAttribute('aria-current');
        active?.link.classList.remove('is-current');
        active = now;
        active.link.setAttribute('aria-current', 'location');
        active.link.classList.add('is-current');
    }
    function schedule() {
        if (pending) return;
        pending = true;
        requestAnimationFrame(update);
    }

    addEventListener('scroll', schedule, { passive: true });
    addEventListener('resize', schedule);
    addEventListener('load', schedule);
    update();
})();
