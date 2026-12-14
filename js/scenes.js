(() => {
    'use strict';
    // The small drawings on the cards. Each is drawn in its finished state, so
    // it reads without JavaScript or motion. Here it is set back to its first
    // state before it is seen and let go when it is: CSS does the moving.
    //   data-play     its drawings play one after another, once
    //   data-mess     its drawings start as a mess and come right with their cards (the problems on the home page)
    //   data-draw     its line icons are drawn in turn, over a faint copy of themselves
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    if (reduced.matches || !('IntersectionObserver' in window)) {
        document.querySelectorAll('.vg').forEach(svg => svg.pauseAnimations?.());
        return;
    }
    const hover = matchMedia('(hover: hover)');
    const when = window.whenSeen;

    // Back to the first state at once, then away: the pieces travel from there to where they belong.
    const arm = scene => scene.classList.add('is-armed');
    const release = scene => { scene.getBoundingClientRect(); scene.classList.remove('is-armed'); };
    // A hand stirs a finished drawing up, gently, and it puts itself right.
    const stir = scene => {
        if (scene.classList.contains('is-stirred')) return;
        scene.classList.add('is-stirred', 'is-armed');
        setTimeout(() => scene.classList.remove('is-armed'), 420);
        setTimeout(() => scene.classList.remove('is-stirred'), 1900);
    };

    // Only a mouse that moves is a hand: cards passing under a resting pointer while the page scrolls stay still.
    const touch = (card, answer) => { if (hover.matches) card.addEventListener('pointerenter', event => { if (event.movementX || event.movementY) answer(); }); };

    document.querySelectorAll('[data-play]').forEach(group => {
        const cards = [...group.children].map(card => ({ card, scene: card.querySelector('.vg'), played: false })).filter(({ scene }) => scene);
        cards.forEach(entry => {
            arm(entry.scene);
            when(entry.card, .3, pace => {
                entry.scene.unpauseAnimations();
                if (entry.played) return;
                entry.played = true;
                // Those that come on screen together play in order, close behind one another.
                const wait = cards.filter(other => other.due > performance.now()).length * 90 * pace;
                entry.due = performance.now() + wait;
                setTimeout(() => release(entry.scene), wait);
            }, () => entry.scene.pauseAnimations());
            touch(entry.card, () => { if (entry.played && performance.now() > entry.due + 1400) stir(entry.scene); });
        });
    });

    document.querySelectorAll('[data-mess]').forEach(group => {
        const cards = [...group.children];
        cards.forEach(card => {
            const scene = card.querySelector('.vg');
            arm(scene);
            touch(card, () => { if (card.classList.contains('is-settled')) stir(scene); });
        });
        // site.js says when a card itself settles; its drawing follows.
        cards.forEach(card => new MutationObserver((_, watch) => {
            if (!card.classList.contains('is-settled')) return;
            watch.disconnect();
            setTimeout(() => card.querySelector('.vg').classList.remove('is-armed'), 90);
        }).observe(card, { attributes: true, attributeFilter: ['class'] }));
    });

    const ns = 'http://www.w3.org/2000/svg';
    document.querySelectorAll('[data-draw]').forEach(group => {
        const rows = [...group.children];
        rows.forEach(row => row.querySelectorAll('.line-icon').forEach(icon => {
            const ghost = document.createElementNS(ns, 'g'), ink = document.createElementNS(ns, 'g');
            ghost.setAttribute('class', 'icon-ghost');
            ink.setAttribute('class', 'icon-ink');
            [...icon.children].forEach(shape => { ghost.append(shape.cloneNode(true)); ink.append(shape); });
            icon.append(ghost, ink);
        }));
        group.classList.add('draw-ready');
        rows.forEach(row => { let drawn = false; when(row, .4, () => { if (!drawn) { drawn = true; row.classList.add('is-drawn'); } }); });
    });
})();
