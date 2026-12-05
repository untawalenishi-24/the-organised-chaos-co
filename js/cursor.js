(() => {
    'use strict';
    // A soft circle of the diamond-dot pattern follows the cursor. It is anchored
    // to the same grid as the cover's blurred dots, scrolls with the page, and
    // fades away over writing. Mouse and trackpad only.
    //
    // Performance: the circle is a small layer that is only ever moved with
    // transforms (its mask never changes), and the pattern inside it slides the
    // opposite way to stay on the page grid. Nothing is repainted while moving.
    const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
    if (!finePointer.matches) return;

    const TILE = 430;
    const SIZE = 400;
    const HALF = SIZE / 2;
    const root = document.documentElement;
    const coverTexture = document.querySelector('.cover-texture');
    const quietZones = '.contact-item, .footer, .cover-logo, .button, img, svg, input, textarea, select';

    const reveal = document.createElement('div');
    const pattern = document.createElement('div');
    reveal.className = 'cursor-reveal';
    pattern.className = 'cursor-reveal-pattern';
    reveal.setAttribute('aria-hidden', 'true');
    reveal.append(pattern);
    document.body.append(reveal);

    let x = -SIZE;
    let y = -SIZE;
    let gridX = 0;      // grid origin in page coordinates
    let gridY = 0;
    let checkedX = -1e4;
    let checkedY = -1e4;
    let checkedScroll = -1;
    let pending = false;
    let visible = false;

    // Measure the cover texture's tile origin once, in page coordinates.
    function measureGrid() {
        if (!coverTexture) return;
        const rect = coverTexture.getBoundingClientRect();
        gridX = rect.left + scrollX + (rect.width - TILE) / 2;
        gridY = rect.top + scrollY + (rect.height - TILE) / 2;
    }

    // Writing is any element that directly holds text, or any of the quiet zones.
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
        // Where the grid origin falls, relative to the circle's top-left corner.
        const offsetX = mod(gridX - scrollX - left, TILE) - TILE;
        const offsetY = mod(gridY - scrollY - top, TILE) - TILE;
        reveal.style.transform = `translate3d(${left}px, ${top}px, 0)`;
        pattern.style.transform = `translate3d(${offsetX}px, ${offsetY}px, 0)`;

        // Only re-check what is under the cursor after it has really moved.
        if (Math.abs(x - checkedX) > 6 || Math.abs(y - checkedY) > 6 || scrollY !== checkedScroll) {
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
    addEventListener('resize', () => { measureGrid(); schedule(); });
    addEventListener('load', measureGrid);
    document.addEventListener('mouseleave', () => {
        visible = false;
        root.classList.remove('cursor-visible');
    });
    measureGrid();
})();
