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
    const photos = $$('[data-parallax]');
    const heroVisual = $('.hero-visual');
    const heroSeal = $('.hero-seal');
    const heroCaption = $('.photo-note');
    const reveals = $$('[data-reveal]');
    const titles = $$('[data-title-motion]');
    const depthLayers = $$('[data-depth]').map(element => ({ element, anchor: element.closest('section'), distance: Number(element.dataset.depth) }));
    let revealObserver;
    let titleObserver;
    const story = $('.about-visual');
    const settles = $$('[data-settle]');
    let framePending = false;
    let layoutPending = false;

    function observeReveals() {
        revealObserver?.disconnect();
        const enabled = !reduced.matches && 'IntersectionObserver' in window;
        document.body.classList.toggle('motion-enabled', enabled);
        if (!enabled) { reveals.forEach(element => element.classList.add('is-visible')); return; }
        revealObserver = new IntersectionObserver(entries => {
            entries.forEach(entry => {
                if (entry.isIntersecting) { entry.target.classList.add('is-visible'); revealObserver.unobserve(entry.target); }
            });
        }, { threshold: .06 });
        reveals.forEach(element => revealObserver.observe(element));
    }

    // Preserve each heading's full accessible name while its visual words settle.
    // Word masks occupy their original space, so the reveal never reflows a scene.
    function prepareTitles() {
        titles.forEach(title => {
            title.setAttribute('aria-label', title.innerText.replace(/\s+/g, ' ').trim());
            const walker = document.createTreeWalker(title, NodeFilter.SHOW_TEXT);
            const nodes = [];
            while (walker.nextNode()) nodes.push(walker.currentNode);
            let index = 0;
            nodes.forEach(node => {
                const fragment = document.createDocumentFragment();
                node.textContent.split(/(\s+)/).filter(Boolean).forEach(word => {
                    if (/^\s+$/.test(word)) { fragment.append(document.createTextNode(word)); return; }
                    const mask = document.createElement('span');
                    const inner = document.createElement('span');
                    mask.className = 'motion-word';
                    mask.setAttribute('aria-hidden', 'true');
                    set(mask, '--word-index', index++);
                    inner.className = 'motion-word-inner';
                    inner.textContent = word;
                    mask.append(inner);
                    fragment.append(mask);
                });
                node.replaceWith(fragment);
            });
            title.classList.add('title-prepared');
        });
    }

    function observeTitles() {
        titleObserver?.disconnect();
        if (reduced.matches || !('IntersectionObserver' in window)) {
            titles.forEach(title => title.classList.add('title-visible'));
            return;
        }
        titleObserver = new IntersectionObserver(entries => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('title-visible');
                    titleObserver.unobserve(entry.target);
                }
            });
        }, { threshold: .12 });
        titles.filter(title => !title.classList.contains('title-visible')).forEach(title => titleObserver.observe(title));
    }

    function configureLayout() {
        layoutPending = false;
        const motion = !reduced.matches;
        if (journey) {
            positionOrbit(motion ? journeyAt : 1, orbit.clientWidth);
        }
        if (!motion) depthLayers.forEach(({ element }) => set(element, '--depth-y', '0px'));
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
        const viewport = innerHeight;
        const headerHeight = header.offsetHeight;
        if (reduced.matches) return;

        // Read scene geometry first. The camera uses composited transforms.
        const photoStates = photos.map(photo => {
            const rect = photo.parentElement.getBoundingClientRect();
            const progress = clamp((viewport / 2 - rect.top - rect.height / 2) / viewport, -1, 1);
            return { offset: progress * Number(photo.dataset.parallax) * 1.6, progress };
        });
        const depthOffsets = depthLayers.map(({ anchor, distance }) => {
            const rect = anchor.getBoundingClientRect();
            return (clamp((viewport - rect.top) / (viewport + rect.height)) - .5) * distance * 2;
        });
        const storyTop = story ? story.getBoundingClientRect().top : 0;

        photos.forEach((photo, index) => {
            set(photo, '--parallax-y', `${photoStates[index].offset.toFixed(2)}px`);
            set(photo, '--photo-scale', (1.14 + Math.abs(photoStates[index].progress) * .025).toFixed(3));
        });
        if (heroVisual) {
            set(heroVisual, '--hero-turn', `${(photoStates[0].progress * 3).toFixed(2)}deg`);
            set(heroSeal, '--seal-y', `${(photoStates[0].progress * -32).toFixed(2)}px`);
            set(heroCaption, '--caption-y', `${(photoStates[0].progress * 24).toFixed(2)}px`);
        }
        depthLayers.forEach(({ element }, index) => set(element, '--depth-y', `${depthOffsets[index].toFixed(2)}px`));
        if (story && wide.matches) set(story, '--story-reveal', smooth(clamp((viewport - storyTop) / (viewport * .75))).toFixed(3));
    }
    function scheduleFrame() {
        if (!framePending) { framePending = true; requestAnimationFrame(updateScroll); }
    }
    // People, process and possibility lie scattered, then find their places by themselves once the scene is on screen.
    let journeyAt = 1, journeyStart = 0;
    function gather(now) {
        journeyStart ||= now;
        journeyAt = clamp((now - journeyStart) / 1700);
        positionOrbit(journeyAt, orbit.clientWidth);
        if (journeyAt < 1) requestAnimationFrame(gather);
    }
    if (journey && 'IntersectionObserver' in window && !reduced.matches) {
        journeyAt = 0;
        const gatherer = new IntersectionObserver(entries => {
            if (!entries.some(entry => entry.isIntersecting)) return;
            gatherer.disconnect();
            setTimeout(() => requestAnimationFrame(gather), 450);
        }, { threshold: .6 });
        gatherer.observe(orbit);
    }

    // Pieces that start out scattered (the problems on the home page, the letters of the name, the crowds) are seen
    // loose for a moment, then settle into their places once most of them are on screen.
    if (settles.length && 'IntersectionObserver' in window && !reduced.matches) {
        const settler = new IntersectionObserver(entries => entries.forEach(entry => {
            if (!entry.isIntersecting) return;
            settler.unobserve(entry.target);
            setTimeout(() => entry.target.classList.add('is-settled'), 550);
        }), { threshold: .5 });
        settles.forEach(element => { element.classList.add('is-loose'); settler.observe(element); });
    }
    addEventListener('scroll', scheduleFrame, { passive: true });
    addEventListener('resize', scheduleLayout);
    addEventListener('pageshow', scheduleLayout);
    addEventListener('load', scheduleLayout);
    document.fonts?.ready.then(scheduleLayout);
    if (journey && 'ResizeObserver' in window) new ResizeObserver(scheduleLayout).observe(journeyStage);
    reduced.addEventListener('change', () => { observeReveals(); observeTitles(); configureLayout(); });
    observeReveals();
    prepareTitles();
    observeTitles();
    configureLayout();
})();
