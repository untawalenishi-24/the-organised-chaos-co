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

    // The guide's face, on the button and at the top of the conversation. css/guide.css gives it its colours.
    const ROBOT = `<svg class="robot" viewBox="0 0 48 48" aria-hidden="true">
        <g class="robot-tie"><path d="M24 40.5 15.5 36.8v7.4ZM24 40.5l8.5-3.7v7.4Z"/><circle cx="24" cy="40.5" r="2.3"/></g>
        <g class="robot-head"><path class="robot-stem" d="M24 5v6"/><circle class="robot-trim" cx="24" cy="4.2" r="2.7"/>
            <rect class="robot-trim" x="3.5" y="17.5" width="8" height="11" rx="3"/><rect class="robot-trim" x="36.5" y="17.5" width="8" height="11" rx="3"/>
            <rect class="robot-shell" x="6.5" y="9" width="35" height="27" rx="11.5"/><rect class="robot-face" x="11" y="13.5" width="26" height="17.5" rx="8"/>
            <g class="robot-eyes"><ellipse cx="18.7" cy="21" rx="2.3" ry="3"/><ellipse cx="29.3" cy="21" rx="2.3" ry="3"/></g><path class="robot-smile" d="M21.2 26.2q2.8 2 5.6 0"/></g></svg>`;

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'guide-button';
    button.setAttribute('aria-haspopup', 'dialog');
    button.setAttribute('aria-expanded', 'false');
    button.innerHTML = `${ROBOT}<span>Ask us</span>`;
    document.body.append(button);

    // Out of the way until the cover has passed, like the header.
    const cover = document.querySelector('.brand-cover');
    if (cover && 'IntersectionObserver' in window) new IntersectionObserver(([entry]) => button.classList.toggle('is-away', entry.intersectionRatio > .3), { threshold: [0, .3, .6] }).observe(cover);

    let loading;
    const load = () => loading ||= Promise.all(['panel', 'brain', 'knowledge', 'booking'].map(name => import(new URL(`guide/${name}.js${version}`, script.src))))
        .then(([panel, brain, knowledge, booking]) => panel.createPanel({ button, robot: ROBOT, services, email: EMAIL, brain, knowledge, booking }))
        .catch(error => { loading = null; throw error; });
    const open = start => load().then(panel => panel.open(start)).catch(() => { location.href = `mailto:${EMAIL}`; });
    button.addEventListener('click', () => open());
    // A hand on its way to the button is enough to start fetching.
    button.addEventListener('pointerenter', () => load().catch(() => {}), { once: true });
})();
