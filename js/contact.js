(() => {
    'use strict';
    // Let's talk: the three ways to begin arrive one after another, and their small drawings are drawn in.
    // Cards that share a row come into view together, so each waits a little for the one before it.
    const cards = [...document.querySelectorAll('.way')];
    if (!cards.length || !window.whenSeen || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    cards.forEach(card => {
        card.classList.add('is-loose');
        whenSeen(card, .25, (pace = 1) => {
            const before = cards.filter(other => other.offsetTop === card.offsetTop && other.offsetLeft < card.offsetLeft).length;
            card.style.setProperty('--wait', `${Math.round(before * 110 * pace)}ms`);
            card.classList.add('is-settled');
        });
    });
})();
