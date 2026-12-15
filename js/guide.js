// Chaos Bot, the site's guide: a small button that opens a conversation. Only this file and its stylesheet load with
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

    // Chaos Bot's face, on the button and at the top of the conversation. css/guide.css gives it its colours.
    // The arm only shows while it waves hello.
    const ROBOT = `<svg class="robot" viewBox="0 0 48 48" aria-hidden="true">
        <path class="robot-arm" d="M33 41.5q7.5-1 11.5-8.5"/><circle class="robot-hand" cx="45.2" cy="31.6" r="2.6"/>
        <g class="robot-tie"><path d="M24 40.5 15.5 36.8v7.4ZM24 40.5l8.5-3.7v7.4Z"/><circle cx="24" cy="40.5" r="2.3"/></g>
        <g class="robot-head"><path class="robot-stem" d="M24 5v6"/><circle class="robot-trim robot-light" cx="24" cy="4.2" r="2.7"/>
            <rect class="robot-trim" x="3.5" y="17.5" width="8" height="11" rx="3"/><rect class="robot-trim" x="36.5" y="17.5" width="8" height="11" rx="3"/>
            <rect class="robot-shell" x="6.5" y="9" width="35" height="27" rx="11.5"/><rect class="robot-face" x="11" y="13.5" width="26" height="17.5" rx="8"/>
            <g class="robot-eyes"><ellipse cx="18.7" cy="21" rx="2.3" ry="3"/><ellipse cx="29.3" cy="21" rx="2.3" ry="3"/></g><path class="robot-smile" d="M21.2 26.2q2.8 2 5.6 0"/></g></svg>`;

    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'guide-button';
    button.setAttribute('aria-haspopup', 'dialog');
    button.setAttribute('aria-expanded', 'false');
    button.setAttribute('aria-label', 'Chat with Chaos Bot');
    button.innerHTML = `${ROBOT}<span class="guide-name">Chaos Bot</span>`;
    document.body.append(button);

    // Once a visit, when the button first comes into view, Chaos Bot waves and says hello. A click on the
    // greeting opens the chat; it leaves by itself after a while.
    const hello = document.createElement('div');
    hello.className = 'guide-hello';
    hello.hidden = true;
    hello.innerHTML = '<p><strong>Hello, I’m Chaos Bot.</strong> The AI guide to this site. Ask me anything, I’m all ears.</p><button type="button" class="guide-hello-close" aria-label="Dismiss"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 7 10 10M17 7 7 17"/></svg></button>';
    document.body.append(hello);
    const SEEN = 'chaos-bot-greeted';
    let greeted = false, greetTimer = 0;
    try { greeted = sessionStorage.getItem(SEEN) === '1'; } catch {}
    const unGreet = () => {
        clearTimeout(greetTimer);
        hello.classList.remove('is-shown');
        button.classList.remove('is-waving');
        setTimeout(() => { if (!hello.classList.contains('is-shown')) hello.hidden = true; }, 400);
    };
    const greet = () => {
        if (greeted || button.classList.contains('is-open')) return;
        greeted = true;
        try { sessionStorage.setItem(SEEN, '1'); } catch {}
        hello.hidden = false;
        requestAnimationFrame(() => requestAnimationFrame(() => hello.classList.add('is-shown')));
        button.classList.add('is-waving');
        greetTimer = setTimeout(unGreet, 12000);
    };
    hello.querySelector('p').addEventListener('click', () => { unGreet(); open(); });
    hello.querySelector('button').addEventListener('click', unGreet);
    // Every so often it waves again, as long as nobody has opened it.
    setInterval(() => {
        if (document.hidden || button.classList.contains('is-away') || button.classList.contains('is-open') || button.classList.contains('is-waving')) return;
        button.classList.add('is-waving');
        setTimeout(() => button.classList.remove('is-waving'), 2400);
    }, 24000);

    // Out of the way until the cover has passed, like the header.
    const cover = document.querySelector('.brand-cover');
    const arrive = () => { if (!greeted) setTimeout(() => { if (!button.classList.contains('is-away')) greet(); }, 1400); };
    if (cover && 'IntersectionObserver' in window) new IntersectionObserver(([entry]) => {
        const away = entry.intersectionRatio > .3;
        button.classList.toggle('is-away', away);
        if (away) { if (hello.classList.contains('is-shown')) unGreet(); } else arrive();
    }, { threshold: [0, .3, .6] }).observe(cover);
    else arrive();

    let loading;
    const load = () => loading ||= Promise.all(['panel', 'brain', 'knowledge', 'booking', 'letter'].map(name => import(new URL(`guide/${name}.js${version}`, script.src))))
        .then(([panel, brain, knowledge, booking, letter]) => panel.createPanel({ button, robot: ROBOT, services, email: EMAIL, brain, knowledge, booking, letter }))
        .catch(error => { loading = null; throw error; });
    const open = start => load().then(panel => panel.open(start)).catch(() => { location.href = `mailto:${EMAIL}`; });
    button.addEventListener('click', () => { unGreet(); open(); });
    // A hand on its way to the button is enough to start fetching.
    button.addEventListener('pointerenter', () => load().catch(() => {}), { once: true });
})();
