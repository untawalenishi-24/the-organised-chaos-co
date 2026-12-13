(() => {
    'use strict';
    // Who we help: the four groups beside one drawing of a business growing
    // (crew.js). When it comes on screen the drawing grows through all four by
    // itself, and the list opens the group it is showing. Choosing a group, by
    // pointer or keyboard, takes over. Without JavaScript all four are open.
    const stage = document.querySelector('.grow');
    if (!stage) return;
    const items = [...stage.querySelectorAll('.grow-item')];
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const PAUSE = 3000;
    let timer = 0, chosen = -1;

    const buttons = items.map((item, index) => {
        const heading = item.querySelector('h2');
        const text = item.querySelector('p');
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'grow-button';
        button.append(...heading.childNodes);
        heading.append(button);
        text.id = `group-${index + 1}`;
        button.setAttribute('aria-controls', text.id);
        button.addEventListener('click', () => { clearTimeout(timer); show(index); });
        return button;
    });
    stage.classList.add('is-live');

    function show(index) {
        chosen = index;
        items.forEach((item, i) => item.classList.toggle('is-open', i === index));
        buttons.forEach((button, i) => button.setAttribute('aria-expanded', String(i === index)));
        window.hairlineFigures?.crew?.go(index);
    }
    function play(index) {
        show(index);
        if (index < items.length - 1) timer = setTimeout(() => play(index + 1), PAUSE);
    }
    show(0);
    document.addEventListener('hairline:ready', event => { if (event.detail === 'crew') window.hairlineFigures.crew.go(chosen); });
    if (reduced.matches || !('IntersectionObserver' in window)) return;
    const watcher = new IntersectionObserver(entries => entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        watcher.disconnect();
        timer = setTimeout(() => play(1), PAUSE * .6);
    }), { threshold: .5 });
    watcher.observe(stage.querySelector('.grow-canvas'));
})();
