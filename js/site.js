(() => {
    'use strict';
    const $ = selector => document.querySelector(selector);
    const $$ = selector => [...document.querySelectorAll(selector)];
    const header = $('.site-header');
    const menu = $('.menu-toggle');
    const nav = $('#site-navigation');
    const wide = matchMedia('(min-width: 900px)');
    const menuWide = matchMedia('(min-width: 1200px)');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const links = $$('nav a');
    const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
    const smooth = value => value * value * (3 - 2 * value);
    const lerp = (start, end, progress) => start + (end - start) * progress;
    const set = (element, property, value) => element.style.setProperty(property, value);

    header.classList.add('nav-enhanced');

    // The header (wordmark, menu and navigation) stays out of the way until the
    // logo cover has scrolled past; the cover then fills the whole first screen.
    const cover = $('.brand-cover');
    if (cover && 'IntersectionObserver' in window) {
        document.body.classList.add('cover-intro');
        header.style.transition = 'none';
        header.classList.toggle('over-cover', cover.getBoundingClientRect().bottom > header.offsetHeight + 1);
        requestAnimationFrame(() => requestAnimationFrame(() => { header.style.transition = ''; }));
        new IntersectionObserver(([entry]) => {
            // A cover with only a sliver left under the header has passed: the page rests exactly at its edge on the first step.
            const over = entry.intersectionRatio > .004;
            header.classList.toggle('over-cover', over);
            if (over) closeMenu();
        }, { rootMargin: `-${header.offsetHeight}px 0px 0px 0px`, threshold: [0, .004] }).observe(cover);
    }

    // Copy the email address for visitors without a mail app set up.
    $$('.copy-email').forEach(button => {
        const status = button.parentElement.querySelector('.copy-status');
        button.hidden = false;
        button.addEventListener('click', async () => {
            const address = button.dataset.copy;
            let copied = false;
            try { await navigator.clipboard.writeText(address); copied = true; } catch {
                const field = Object.assign(document.createElement('textarea'), { value: address });
                field.setAttribute('readonly', '');
                field.style.cssText = 'position:fixed;opacity:0';
                document.body.append(field);
                field.select();
                try { copied = document.execCommand('copy'); } catch { copied = false; }
                field.remove();
            }
            status.textContent = copied ? 'Copied.' : address;
            clearTimeout(button.resetTimer);
            button.resetTimer = setTimeout(() => { status.textContent = ''; }, 2600);
        });
    });
    menu.hidden = false;
    function closeMenu() { menu.setAttribute('aria-expanded', 'false'); nav.classList.remove('is-open'); }
    menu.addEventListener('click', () => {
        const open = menu.getAttribute('aria-expanded') !== 'true';
        menu.setAttribute('aria-expanded', String(open));
        nav.classList.toggle('is-open', open);
    });
    links.forEach(link => link.addEventListener('click', closeMenu));
    document.addEventListener('keydown', event => {
        if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') { closeMenu(); menu.focus(); }
    });
    document.addEventListener('click', event => { if (!header.contains(event.target)) closeMenu(); });
    header.addEventListener('focusout', event => { if (!header.contains(event.relatedTarget)) closeMenu(); });
    menuWide.addEventListener('change', closeMenu);

    // The header follows the page: the part crossing the middle of the screen is lit, and the folded menu names it.
    const parts = links.map(link => ({ link, section: document.getElementById(link.hash.slice(1)) })).filter(({ section }) => section);
    const menuLabel = $('.menu-label');
    let here = parts.find(({ link }) => link.classList.contains('is-current'));
    function follow() {
        const now = parts.filter(({ section }) => section.getBoundingClientRect().top <= innerHeight / 2).pop() || parts[0];
        if (!now || now === here) return;
        here?.link.classList.remove('is-current');
        here?.link.removeAttribute('aria-current');
        here = now;
        now.link.classList.add('is-current');
        now.link.setAttribute('aria-current', 'true');
        const label = now.link.querySelector('.rail-label');
        menuLabel.replaceChildren(...[...label.childNodes].map(node => node.cloneNode(true)));
        menu.setAttribute('aria-label', `Menu, you are at ${label.lastChild.textContent}`);
    }

    const journey = $('.clarity-journey');
    const journeyStage = $('.journey-stage');
    const orbit = $('.clarity-orbit');
    const orbitTiles = $$('[data-orbit]');
    const settles = $$('[data-settle]');
    let framePending = false;
    let layoutPending = false;

    function configureLayout() {
        layoutPending = false;
        if (journey) positionOrbit(reduced.matches ? 1 : journeyAt, orbit.clientWidth);
        scheduleFrame();
    }
    function scheduleLayout() {
        if (!layoutPending) { layoutPending = true; requestAnimationFrame(configureLayout); }
    }

    // Each tile's slot on the dashed circle, as a fraction of the scene's width.
    const orbitSlots = [[0, -0.35], [0.3031, 0.175], [-0.3031, 0.175]];
    function positionOrbit(progress, size) {
        const eased = smooth(progress);
        const scattered = [[-.28, -.25, -18], [.29, -.08, 16], [-.15, .30, -12]];
        orbitTiles.forEach((tile, index) => {
            const [x, y, turn] = scattered[index];
            const arc = Math.sin(progress * Math.PI) * (index === 1 ? -10 : 10);
            const [slotX, slotY] = orbitSlots[index];
            set(tile, '--tile-x', `${(lerp(x * size, slotX * size, eased) + arc).toFixed(2)}px`);
            set(tile, '--tile-y', `${lerp(y * size, slotY * size, eased).toFixed(2)}px`);
            set(tile, '--tile-turn', `${lerp(turn, 0, eased).toFixed(2)}deg`);
        });
        set(orbit, '--orbit-turn', `${(progress * 80).toFixed(2)}deg`);
        set(orbit, '--core-y', `${(-16 * eased).toFixed(2)}px`);
        set(orbit, '--core-scale', (.92 + eased * .08).toFixed(3));
        set(journey, '--journey-progress', progress.toFixed(3));
    }

    function updateScroll() {
        framePending = false;
        follow();
    }
    function scheduleFrame() {
        if (!framePending) { framePending = true; requestAnimationFrame(updateScroll); }
    }
    // People, process and possibility lie scattered, then find their places by themselves once the scene is on screen.
    let journeyAt = 1, journeyStart = 0, journeyTime = 1200;
    function gather(now) {
        journeyStart ||= now;
        journeyAt = clamp((now - journeyStart) / journeyTime);
        positionOrbit(journeyAt, orbit.clientWidth);
        if (journeyAt < 1) requestAnimationFrame(gather);
    }
    if (journey && window.whenSeen && !reduced.matches) {
        journeyAt = 0;
        whenSeen(orbit, .3, pace => { if (!journeyAt && !journeyStart) { journeyTime = 1500 * pace; requestAnimationFrame(gather); } });
    }

    // Pieces that start out scattered (the problems on the home page, the letters of the name, the crowds) settle
    // into their places as they come into view: one by one when they are a list, so the last is seen as well as the first.
    if (settles.length && window.whenSeen && !reduced.matches) {
        settles.forEach(group => [...group.children].forEach(piece => {
            piece.classList.add('is-loose');
            whenSeen(piece, .35, () => piece.classList.add('is-settled'));
        }));
    }
    // Headings rise into place word by word as they arrive. Each word sits in a frame of its own size, so nothing
    // around it moves, and the heading keeps its whole text for screen readers.
    if (window.whenSeen && !reduced.matches) {
        $$('main h1[id], main h2[id]').forEach(title => {
            title.setAttribute('aria-label', title.innerText.replace(/\s+/g, ' ').trim());
            const walker = document.createTreeWalker(title, NodeFilter.SHOW_TEXT), nodes = [];
            while (walker.nextNode()) nodes.push(walker.currentNode);
            let count = 0;
            nodes.forEach(node => node.replaceWith(...node.textContent.split(/(\s+)/).filter(Boolean).map(word => {
                if (/^\s+$/.test(word)) return word;
                const frame = document.createElement('span'), inner = document.createElement('span');
                frame.className = 'word';
                frame.setAttribute('aria-hidden', 'true');
                inner.textContent = word;
                set(inner, '--word', count++);
                frame.append(inner);
                return frame;
            })));
            // A long heading takes no longer to arrive than a short one.
            set(title, '--step', `${Math.min(75, 520 / count).toFixed(0)}ms`);
            title.classList.add('is-waiting');
            whenSeen(title, .35, () => title.classList.remove('is-waiting'));
        });
    }
    addEventListener('scroll', scheduleFrame, { passive: true });
    addEventListener('resize', scheduleLayout);
    addEventListener('pageshow', scheduleLayout);
    addEventListener('load', scheduleLayout);
    document.fonts?.ready.then(scheduleLayout);
    if (journey && 'ResizeObserver' in window) new ResizeObserver(scheduleLayout).observe(journeyStage);
    reduced.addEventListener('change', configureLayout);
    configureLayout();
})();
