(() => {
    'use strict';
    // The softened leather lies under the whole page. Around the cursor a soft
    // circle of the crisp diamond-dot pattern shows through it, on the same
    // grid, behind everything that sits on the surface. Mouse and trackpad only.
    //
    // Performance: the layer is small and only ever moves by transform; the
    // pattern inside it slides the other way to stay on the page's grid.
    const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
    if (!finePointer.matches) return;

    const TILE = 430;
    const SIZE = 400;
    const HALF = SIZE / 2;
    const root = document.documentElement;

    const make = (className, parent) => {
        const element = document.createElement('div');
        element.className = className;
        element.setAttribute('aria-hidden', 'true');
        parent.prepend(element);
        return element;
    };
    // Behind the whole page, straight on the surface: words, cards and drawings all stay on top.
    const field = make('cursor-field', document.body);
    const dotLayer = make('cursor-dots', field);
    const pattern = make('cursor-dots-pattern', dotLayer);

    let x = -SIZE;
    let y = -SIZE;
    let gridX = 0;      // where a tile of the surface starts across the page; down the page it starts at the top
    let pending = false;
    let visible = false;

    // The surface is tiled from the middle of the page's width.
    function measure() { gridX = (root.clientWidth - TILE) / 2; }

    const mod = (value, base) => ((value % base) + base) % base;

    // Everything is placed in the page, not on the screen, so the browser carries the dots along
    // with the surface when it scrolls and they can never slip against it.
    function frame() {
        pending = false;
        const left = x + scrollX - HALF;
        const top = y + scrollY - HALF;
        dotLayer.style.transform = `translate3d(${left}px, ${top}px, 0)`;
        pattern.style.transform = `translate3d(${mod(gridX - left, TILE) - TILE}px, ${mod(-top, TILE) - TILE}px, 0)`;
    }
    function schedule() {
        if (pending) return;
        pending = true;
        requestAnimationFrame(frame);
    }

    addEventListener('pointermove', event => {
        if (event.pointerType !== 'mouse' || !event.isTrusted) return;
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
    document.addEventListener('mouseleave', () => {
        visible = false;
        root.classList.remove('cursor-visible');
    });
    measure();
})();
