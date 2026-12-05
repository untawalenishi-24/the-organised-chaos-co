(() => {
    'use strict';
    // Around the cursor: on the logo cover, a soft circle of the diamond-dot
    // pattern drawn behind the logo and buttons, on the cover's own grid;
    // everywhere else, a barely-there pool of warm light. Mouse and trackpad only.
    //
    // Performance: both layers are small and only ever move by transform; the
    // pattern inside the dot layer slides the other way to stay on the grid.
    const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
    if (!finePointer.matches) return;

    const TILE = 430;
    const SIZE = 400;
    const HALF = SIZE / 2;
    const root = document.documentElement;
    const cover = document.querySelector('.brand-cover');
    const coverTexture = document.querySelector('.cover-texture');

    const make = (className, parent, after) => {
        const element = document.createElement('div');
        element.className = className;
        element.setAttribute('aria-hidden', 'true');
        if (after) after.after(element); else parent.append(element);
        return element;
    };
    // The light floats above the page; the dots sit inside the cover, between
    // the leather texture and the logo, so the lettering stays on top.
    const lightLayer = make('cursor-reveal', document.body);
    make('cursor-light', lightLayer);
    const dotLayer = coverTexture ? make('cursor-dots', null, coverTexture) : null;
    const pattern = dotLayer ? make('cursor-dots-pattern', dotLayer) : null;

    let x = -SIZE;
    let y = -SIZE;
    let gridX = 0;      // the cover's tile origin, in page coordinates
    let gridY = 0;
    let coverTop = 0;   // the cover's extent, in page coordinates
    let coverBottom = 0;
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

    const mod = (value, base) => ((value % base) + base) % base;

    function frame() {
        pending = false;
        const left = x - HALF;
        const top = y - HALF;
        const move = `translate3d(${left}px, ${top}px, 0)`;
        lightLayer.style.transform = move;
        if (dotLayer) {
            dotLayer.style.transform = move;
            const offsetX = mod(gridX - scrollX - left, TILE) - TILE;
            const offsetY = mod(gridY - scrollY - top, TILE) - TILE;
            pattern.style.transform = `translate3d(${offsetX}px, ${offsetY}px, 0)`;
        }
        const pageY = y + scrollY;
        root.classList.toggle('cursor-on-cover', pageY >= coverTop && pageY < coverBottom);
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
