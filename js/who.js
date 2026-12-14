(() => {
    'use strict';
    // Who we help: the four groups, all written out, beside one drawing of a
    // business growing (crew.js). When it comes on screen the drawing grows
    // through all four by itself, and a gold line marks the group it is
    // showing. A pointer or a tap on a group shows that size.
    const stage = document.querySelector('.grow');
    if (!stage) return;
    const items = [...stage.querySelectorAll('.grow-item')];
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const PAUSE = 800;
    let pause = PAUSE;
    let timer = 0, chosen = -1;

    function show(index) {
        if (index === chosen) return;
        chosen = index;
        items.forEach((item, i) => item.classList.toggle('is-shown', i === index));
        window.hairlineFigures?.crew?.go(index);
    }
    function play(index) {
        show(index);
        if (index < items.length - 1) timer = setTimeout(() => play(index + 1), pause);
    }
    items.forEach((item, index) => ['pointerenter', 'click'].forEach(name => item.addEventListener(name, event => {
        // The page moving under a resting mouse is not a choice; only a mouse that moves is.
        if (name === 'pointerenter' && (event.pointerType !== 'mouse' || !(event.movementX || event.movementY))) return;
        clearTimeout(timer);
        show(index);
    })));
    document.addEventListener('hairline:ready', event => { if (event.detail === 'crew') window.hairlineFigures.crew.go(chosen); });
    if (reduced.matches || !('IntersectionObserver' in window)) { show(items.length - 1); return; }
    show(0);
    let begun = false;
    whenSeen(stage.querySelector('.grow-canvas'), .3, (pace, time) => {
        if (begun) return;
        begun = true;
        // Passing quickly there is only time for the last size; otherwise it grows through all of them.
        pause = Math.min(PAUSE, (time * .6 - 400) / items.length);
        if (pause < 220) show(items.length - 1);
        else timer = setTimeout(() => play(1), pause * .4);
    });
})();
