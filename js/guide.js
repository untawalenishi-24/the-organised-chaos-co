// The site's guide: a small button that opens a conversation. Only this file and its stylesheet load with
// the page; the rest arrives the first time someone opens it. See assistant/README.md.
(() => {
    'use strict';
    const SERVICES = {
        // Where calls are booked: the event https://cal.com/<username>/<event>. No key is needed.
        calendar: { api: 'https://api.cal.com/v2', username: 'nishi-untawale-yuy2ib', event: '30min', minutes: 30 },
        // The Cloudflare Worker in assistant/worker. Left empty, the guide answers from the browser alone.
        answers: 'https://site-guide.aditya-rai7297.workers.dev/',
    };
    const script = document.currentScript;
    const version = new URL(script.src).search;
    const services = { ...SERVICES, ...window.guideServices };
    const EMAIL = 'controlroom@theorganisedchaosco.com';

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'guide-button';
    button.setAttribute('aria-haspopup', 'dialog');
    button.setAttribute('aria-expanded', 'false');
    button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5.5h14a1.5 1.5 0 0 1 1.5 1.5v8.5A1.5 1.5 0 0 1 19 17h-7l-4.5 3.5V17H5a1.5 1.5 0 0 1-1.5-1.5V7A1.5 1.5 0 0 1 5 5.5Z"/><path d="M8 10h8M8 13h5"/></svg><span>Ask us</span>';
    document.body.append(button);

    // Out of the way until the cover has passed, like the header.
    const cover = document.querySelector('.brand-cover');
    if (cover && 'IntersectionObserver' in window) new IntersectionObserver(([entry]) => button.classList.toggle('is-away', entry.intersectionRatio > .3), { threshold: [0, .3, .6] }).observe(cover);

    let loading;
    const load = () => loading ||= Promise.all(['panel', 'brain', 'knowledge', 'booking'].map(name => import(new URL(`guide/${name}.js${version}`, script.src))))
        .then(([panel, brain, knowledge, booking]) => panel.createPanel({ button, services, email: EMAIL, brain, knowledge, booking }))
        .catch(error => { loading = null; throw error; });
    const open = start => load().then(panel => panel.open(start)).catch(() => { location.href = `mailto:${EMAIL}`; });
    button.addEventListener('click', () => open());
    // A hand on its way to the button is enough to start fetching.
    button.addEventListener('pointerenter', () => load().catch(() => {}), { once: true });
})();
