(() => {
    'use strict';
    // The menu is the section list. It names every section and lights the one you
    // are in; on smaller screens its button names the current section too. Its
    // links are ordinary section links, so the pager carries the page to a
    // section's first step; without the pager the browser scrolls.
    const nav = document.querySelector('.timeline');
    if (!nav) return;
    const label = document.querySelector('.menu-toggle .menu-label');
    const toggle = document.querySelector('.menu-toggle');

    const items = [...nav.querySelectorAll('a[data-rail]')].map(link => ({
        link,
        name: link.textContent.replace(/^\s*\d+/, '').trim(),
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
        if (label) {
            label.replaceChildren(...[...active.link.querySelector('.rail-label').childNodes].map(node => node.cloneNode(true)));
            toggle?.setAttribute('aria-label', `Sections menu, you are in ${active.name}`);
        }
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
