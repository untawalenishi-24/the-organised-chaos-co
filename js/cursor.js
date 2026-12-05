(() => {
    'use strict';
    // Around the cursor: on the logo cover, a soft circle of the diamond-dot
    // pattern, anchored to the cover's own blurred dots and hidden over the
    // lettering; everywhere else, a faint pool of warm light. Mouse and
    // trackpad only.
    //
    // Performance: one small layer that only ever moves by transform; the
    // pattern inside slides the other way to stay on the cover's grid.
    const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
    if (!finePointer.matches) return;

    const TILE = 430;
    const SIZE = 400;
    const HALF = SIZE / 2;
    const root = document.documentElement;
    const cover = document.querySelector('.brand-cover');
    const coverTexture = document.querySelector('.cover-texture');
    const quietZones = '.cover-logo, .button, img, svg, input, textarea, select';

    const reveal = document.createElement('div');
    const pattern = document.createElement('div');
    const light = document.createElement('div');
    reveal.className = 'cursor-reveal';
    pattern.className = 'cursor-reveal-pattern';
    light.className = 'cursor-light';
    reveal.setAttribute('aria-hidden', 'true');
    reveal.append(light, pattern);
    document.body.append(reveal);

    let x = -SIZE;
    let y = -SIZE;
    let gridX = 0;      // the cover's tile origin, in page coordinates
    let gridY = 0;
    let coverTop = 0;   // the cover's extent, in page coordinates
    let coverBottom = 0;
    let checkedX = -1e4;
    let checkedY = -1e4;
    let checkedScroll = -1;
    let pending = false;
    let visible = false;

    function measure() {
        if (coverTexture) {
            const rect = coverTexture.getBoundingClientRect();
            gridX = rect.left + scrollX + (rect.width - TILE) / 2;
            gridY = rect.top + scrollY + (rect.height - TILE) / 2;
        }
        if (cover) {
            const rect = cover.getBoundingClientRect();
            coverTop = rect.top + scrollY;
            coverBottom = rect.bottom + scrollY;
        }
    }

    // On the cover, the dots stay off any lettering, the logo and the buttons.
    function overWriting() {
        const element = document.elementFromPoint(x, y);
        if (!element) return false;
        if (element.closest(quietZones)) return true;
        for (const node of element.childNodes) {
            if (node.nodeType === 3 && node.textContent.trim()) return true;
        }
        return false;
    }

    const mod = (value, base) => ((value % base) + base) % base;

    function frame() {
        pending = false;
        const left = x - HALF;
        const top = y - HALF;
        const offsetX = mod(gridX - scrollX - left, TILE) - TILE;
        const offsetY = mod(gridY - scrollY - top, TILE) - TILE;
        reveal.style.transform = `translate3d(${left}px, ${top}px, 0)`;
        pattern.style.transform = `translate3d(${offsetX}px, ${offsetY}px, 0)`;

        const pageY = y + scrollY;
        const onCover = pageY >= coverTop && pageY < coverBottom;
        root.classList.toggle('cursor-on-cover', onCover);

        if (onCover && (Math.abs(x - checkedX) > 6 || Math.abs(y - checkedY) > 6 || scrollY !== checkedScroll)) {
            checkedX = x;
            checkedY = y;
            checkedScroll = scrollY;
            root.classList.toggle('cursor-over-writing', overWriting());
        }
    }
    function schedule() {
        if (pending) return;
        pending = true;
        requestAnimationFrame(frame);
    }

    addEventListener('pointermove', event => {
        if (event.pointerType !== 'mouse') return;
        x = event.clientX;
        y = event.clientY;
        if (!visible) {
            visible = true;
            root.classList.add('cursor-visible');
        }
        schedule();
    }, { passive: true });
    addEventListener('scroll', () => { if (visible) schedule(); }, { passive: true });
    addEventListener('resize', () => { measure(); schedule(); });
    addEventListener('load', measure);
    document.fonts?.ready.then(measure);
    document.addEventListener('mouseleave', () => {
        visible = false;
        root.classList.remove('cursor-visible');
    });
    measure();
})();
