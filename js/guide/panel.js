// The conversation: what is shown, where the page goes, and what happens to each message.
// Everything a visitor types is only ever written back with textContent.

const el = (tag, className, text) => Object.assign(document.createElement(tag), className ? { className } : {}, text ? { textContent: text } : {});
const LIMIT = 400;

export function createPanel({ button, robot, services, email, brain: { createBrain, intent, headcount }, knowledge: { TOPICS, TOUR, TALK }, booking: { createBooking }, letter: { createLetter } }) {
    const brain = createBrain(TOPICS);
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const touch = matchMedia('(hover: none)');

    const panel = el('section', 'guide');
    panel.hidden = true;
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-labelledby', 'guide-title');
    panel.innerHTML = `
        <header class="guide-head">${robot}<div class="guide-title"><h2 id="guide-title">Chaos Bot</h2><p>At your service</p></div>
            <button type="button" class="guide-fold" aria-label="Show the whole conversation"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 14 6-6 6 6"/></svg></button>
            <button type="button" class="guide-close" aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button></header>
        <div class="guide-log" role="log" aria-live="polite" tabindex="0" aria-label="Conversation"></div>
        <form class="guide-form"><label class="guide-label" for="guide-input">Your question</label>
            <input id="guide-input" name="question" type="text" autocomplete="off" maxlength="${LIMIT}" enterkeyhint="send" placeholder="Ask a question">
            <button type="submit" aria-label="Send"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg></button></form>`;
    document.body.append(panel);
    const log = panel.querySelector('.guide-log');
    const form = panel.querySelector('.guide-form');
    const input = panel.querySelector('input');
    const fold = panel.querySelector('.guide-fold');

    // What the guide remembers, for as long as the page is open.
    const memory = { topic: null, offers: [], size: 0, needs: [], asked: [], tour: -1, misses: 0 };
    let booking = null, letter = null;
    let turn = 0;

    // ---- The page ----
    let marked = null, markTimer = 0;
    function travel(topic) {
        const goal = topic.at && document.querySelector(topic.at);
        if (!goal) return false;
        const item = topic.mark && (document.querySelector(`${topic.at} ${topic.mark}`) || document.querySelector(topic.mark));
        const aim = item || goal;
        if (!window.pager?.active || !window.pager.show(aim)) aim.scrollIntoView({ behavior: reduced.matches ? 'auto' : 'smooth', block: item ? 'center' : 'start' });
        marked?.classList.remove('guide-mark');
        clearTimeout(markTimer);
        marked = item || null;
        if (item) { item.classList.add('guide-mark'); markTimer = setTimeout(() => item.classList.remove('guide-mark'), 5200); }
        compact(true);
        return true;
    }
    // Folded down while the page is being shown, so the section has the screen.
    function compact(on) {
        panel.classList.toggle('is-compact', on);
        fold.hidden = !on;
        requestAnimationFrame(toEnd);
    }
    fold.addEventListener('click', () => { compact(false); input.focus({ preventScroll: true }); });

    // ---- The conversation ----
    let lastTurn = null;
    function toEnd() {
        // The start of the newest exchange, or the end of it if it all fits.
        const top = lastTurn ? lastTurn.offsetTop - 8 : 0;
        log.scrollTop = Math.min(top, log.scrollHeight - log.clientHeight);
    }
    // The window changes height while it folds; the newest answer stays in view throughout.
    if ('ResizeObserver' in window) new ResizeObserver(toEnd).observe(log);
    function add(node) { log.append(node); lastTurn = node; toEnd(); return node; }
    function heard(text) { add(el('p', 'guide-you', text)); }
    function clearOffers() { log.querySelectorAll('.guide-offers').forEach(node => node.remove()); }
    // Figures keep the site's own numerals.
    function figures(node, text) {
        text.split(/(\d+(?:[:.]\d+)?)/).forEach((piece, at) => { if (piece) node.append(at % 2 ? el('span', 'num', piece) : piece); });
        return node;
    }
    // An address in an answer becomes a link; nothing else does.
    function write(node, text) {
        text.split(email).forEach((part, index) => {
            if (index) node.append(Object.assign(el('a', '', email), { href: `mailto:${email}` }));
            figures(node, part);
        });
    }
    function say(text, offers = [], extra = null) {
        clearOffers();
        const group = el('div', 'guide-turn');
        const line = el('p', 'guide-says');
        write(line, text);
        group.append(line);
        if (extra) group.append(extra);
        if (offers.length) {
            const list = el('div', 'guide-offers');
            offers.forEach(offer => {
                const label = figures(el('span'), offer.label);
                const node = offer.href ? Object.assign(el('a', 'guide-offer'), { href: offer.href }, offer.out ? { target: '_blank', rel: 'noopener noreferrer' } : {}) : Object.assign(el('button', 'guide-offer'), { type: 'button' });
                node.append(label);
                if (offer.main) node.classList.add('is-main');
                // A choice that can be ticked and unticked, several at once, without moving on.
                if (offer.toggle) {
                    node.classList.add('is-toggle');
                    node.setAttribute('aria-pressed', String(Boolean(offer.on)));
                    node.addEventListener('click', () => { const on = node.getAttribute('aria-pressed') !== 'true'; node.setAttribute('aria-pressed', String(on)); offer.run(on); });
                    list.append(node);
                    return;
                }
                node.addEventListener('click', () => {
                    if (offer.href) { offer.run?.(); return; }
                    if (!offer.silent) heard(offer.label);
                    offer.run();
                    if (!touch.matches) input.focus({ preventScroll: true });
                });
                list.append(node);
            });
            group.append(list);
        }
        add(group);
        memory.offers = offers;
    }
    // The box says what it is waiting for, and phones show the keyboard that suits it.
    function hint(text = 'Ask a question', mode = 'text') {
        input.placeholder = text;
        input.inputMode = mode;
        input.autocapitalize = mode === 'email' ? 'none' : 'sentences';
    }
    function pause(on) {
        log.querySelector('.guide-wait')?.remove();
        panel.setAttribute('aria-busy', String(on));
        if (!on) return;
        const wait = el('p', 'guide-wait');
        wait.append(el('span'), el('span'), el('span'));
        wait.setAttribute('aria-label', 'One moment');
        log.append(wait);
        log.scrollTop = log.scrollHeight;
    }

    // ---- What can be offered, and done ----
    const ACTIONS = {
        book: { label: 'Book a call', run: () => book() },
        tour: { label: 'Walk me through the page', run: () => tour(0) },
        letter: { label: 'Help me write to you', main: true, run: () => startLetter() },
        write: { label: 'Email us myself', href: `mailto:${email}` },
    };
    const offer = id => ACTIONS[id] || { label: brain.get(id).name, run: () => tell(brain.get(id)) };
    const offersFor = ids => ids.map(offer);

    function remember(topic) {
        memory.topic = topic;
        if (topic.service && !memory.needs.includes(topic.name)) memory.needs.push(topic.name);
    }
    function tell(topic, lead = '') {
        memory.misses = 0;
        memory.tour = -1;
        remember(topic);
        // A business problem gets an offer to put it in writing there and then.
        const next = topic.service ? ['letter', ...topic.next.filter(id => !['contact', topic.id].includes(id))] : topic.next.filter(id => id !== topic.id);
        say(lead + topic.say, offersFor(next.slice(0, 3)).map(item => item.label === ACTIONS.letter.label && topic.service ? { ...item, label: 'Write to us about this' } : item));
        travel(topic);
    }
    function several(topics, lead) {
        memory.misses = 0;
        topics.forEach(remember);
        const names = topics.map(topic => topic.service);
        say(`${lead}That touches ${names.slice(0, -1).join(', ')} and ${names.at(-1)}. They can be combined into one engagement, and we’d start with whatever needs attention first.`, [...topics.map(topic => offer(topic.id)), offer('contact')].slice(0, 4));
        travel({ at: '#services' });
    }
    function tour(index) {
        if (index < 0) index = 0;
        if (index >= TOUR.length) { memory.tour = -1; say('And that’s the grand tour. What would you like to know more about?', offersFor(['services', 'price', 'contact'])); return; }
        const [at, text] = TOUR[index];
        memory.tour = index;
        const last = index === TOUR.length - 1;
        say(text, last ? offersFor(['contact', 'price', 'services']) : [{ label: 'Next', main: true, silent: true, run: () => tour(index + 1) }, ...(index ? [{ label: 'Back', silent: true, run: () => tour(index - 1) }] : []), { label: 'Stop here', silent: true, run: () => { memory.tour = -1; say(TALK.good, offersFor(['services', 'models', 'contact'])); } }]);
        travel({ at });
        if (last) memory.tour = -1;
    }
    function startLetter() {
        memory.tour = -1;
        booking = null;
        panel.classList.add('is-letter');
        letter = createLetter({ el, figures, say, hint, travel, unfold: () => compact(false), notes: memory, done: () => { letter = null; panel.classList.remove('is-letter'); }, after: () => offersFor(['process', 'services']), onward: next => { letter = null; panel.classList.remove('is-letter'); if (next === 'book') book(); } });
        letter.begin();
    }
    function book() {
        memory.tour = -1;
        letter = null;
        panel.classList.remove('is-letter');
        compact(false);
        booking = createBooking({ el, figures, say, hint, pause, email, calendar: services.calendar, notes: { needs: [...memory.needs], size: memory.size }, done: () => { booking = null; }, after: () => offersFor(['process', 'services']) });
        booking.begin();
    }

    // A question the browser is unsure of goes to the connected service, if there is one. It may only name
    // entries the guide already has; its words are checked there and again here.
    async function askService(text) {
        if (!services.answers) return null;
        const stop = new AbortController();
        const timer = setTimeout(() => stop.abort(), 9000);
        try {
            const response = await fetch(services.answers, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question: text, earlier: memory.asked.slice(-3, -1), topic: memory.topic?.id || '' }), signal: stop.signal });
            if (!response.ok) return null;
            const { reply, show, act } = await response.json();
            if (typeof reply !== 'string' || !reply || reply.length > 600 || /https?:|www\.|<|>/.test(reply)) return null;
            return { reply, topic: brain.get(show) || null, act: act === 'book' ? 'book' : '' };
        } catch { return null; } finally { clearTimeout(timer); }
    }

    async function unsure(text, result, mine) {
        pause(true);
        const helped = await askService(text);
        if (mine !== turn) return;
        pause(false);
        if (helped) {
            memory.misses = 0;
            if (helped.topic) remember(helped.topic);
            const next = helped.topic ? helped.topic.next.filter(id => !['book', 'contact'].includes(id)).slice(0, 2) : ['services'];
            say(helped.reply, offersFor(helped.act ? ['book', ...next] : [...next, helped.topic?.id === 'contact' ? 'book' : 'contact']));
            if (helped.topic) travel(helped.topic);
            return;
        }
        if (result.kind === 'unsure') { say(TALK.unsure, offersFor(result.topics.map(topic => topic.id))); return; }
        memory.misses++;
        const question = `mailto:${email}?subject=${encodeURIComponent('A question from the website')}&body=${encodeURIComponent(text)}`;
        say(TALK.lost, [{ label: 'Email us this question', href: question }, ...offersFor(memory.misses > 1 ? ['contact', 'tour'] : ['services', 'price', 'contact'])]);
    }

    function receive(text) {
        const mine = ++turn;
        pause(false);
        memory.asked.push(text);
        const wish = intent(text);
        const size = headcount(text);
        if (size) memory.size = size;

        // In the middle of a letter, an answer is an answer; a clear question still gets its reply.
        if (letter) {
            if (wish === 'stop') { letter = null; panel.classList.remove('is-letter'); hint(); say('No problem, nothing was sent. What you filled in stays on the page, should you change your mind.', offersFor(['services', 'book', 'contact'])); return; }
            if (wish === 'tricks' || wish === 'rude') { say(TALK[wish]); letter.again(); return; }
            if (wish === 'book') { book(); return; }
            if (letter.take(text, wish)) return;
            const aside = brain.answer(text);
            if (aside.kind === 'one') { say(aside.topic.say); letter.again(); return; }
            letter.again(true);
            return;
        }
        // In the middle of booking, an answer is an answer; a clear question still gets its reply.
        if (booking) {
            if (wish === 'stop' || wish === 'no' && booking.canStop()) { booking = null; hint(); say('No problem, nothing was booked. I’ll be right here.', offersFor(['services', 'price', 'contact'])); return; }
            if (wish === 'tricks' || wish === 'rude') { say(TALK[wish]); booking.again(); return; }
            if (booking.take(text, wish)) return;
            const aside = brain.answer(text);
            if (aside.kind === 'one') { say(aside.topic.say); booking.again(); return; }
            booking.again(true);
            return;
        }
        switch (wish) {
            case 'empty': say(TALK.unsure, offersFor(['services', 'price', 'contact'])); return;
            case 'english': say(TALK.english, offersFor(['write'])); return;
            case 'tricks': say(TALK.tricks, offersFor(['services', 'price', 'process'])); return;
            case 'rude': say(TALK.rude, offersFor(['services', 'contact'])); return;
            case 'hello': say(TALK.hello, offersFor(['services', 'price', 'tour'])); return;
            case 'thanks': say(TALK.thanks, offersFor(['contact', 'tour'])); return;
            case 'bye': say(TALK.bye); return;
            case 'tour': tour(0); return;
            case 'book': book(); return;
            case 'letter': startLetter(); return;
            case 'stop': memory.tour = -1; say(TALK.good, offersFor(['services', 'models', 'contact'])); return;
            case 'back': if (memory.tour > 0) { tour(memory.tour - 1); return; } break;
            case 'next': if (memory.tour >= 0) { tour(memory.tour + 1); return; } // falls through
            case 'more': case 'yes': {
                const first = memory.offers.find(item => item.run);
                if (first) { first.run(); return; }
                say(TALK.hello, offersFor(['services', 'price', 'tour']));
                return;
            }
            case 'no': case 'good': say(TALK.good, offersFor(['services', 'models', 'contact'])); return;
            case 'show': if (memory.topic) { travel(memory.topic); return; } break;
        }
        if (text.length > LIMIT - 20) { say(TALK.long); return; }
        const lead = size ? `Noted, a team of ${size}. ` : '';
        const result = brain.answer(text);
        if (result.kind === 'one') { tell(result.topic, lead); return; }
        if (result.kind === 'several') { several(result.topics, lead); return; }
        if (size && result.kind === 'none') { say(`${lead}What’s taking up most of your time with them?`, offersFor(['organisational-architecture', 'performance-architecture', 'organisational-infrastructure', 'hiring'])); return; }
        unsure(text, result, mine);
    }

    form.addEventListener('submit', event => {
        event.preventDefault();
        const text = input.value.trim().slice(0, LIMIT);
        if (!text || panel.getAttribute('aria-busy') === 'true') return;
        input.value = '';
        heard(text);
        receive(text);
    });

    // ---- Opening and closing ----
    function close() {
        panel.classList.remove('is-open');
        button.classList.remove('is-open');
        button.setAttribute('aria-expanded', 'false');
        const away = () => { if (!panel.classList.contains('is-open')) panel.hidden = true; };
        if (reduced.matches) away(); else setTimeout(away, 260);
        button.focus({ preventScroll: true });
    }
    panel.querySelector('.guide-close').addEventListener('click', close);
    panel.addEventListener('keydown', event => { if (event.key === 'Escape') close(); event.stopPropagation(); });
    // The page must not move while the conversation is being scrolled.
    ['wheel', 'touchstart', 'touchmove', 'touchend'].forEach(name => panel.addEventListener(name, event => event.stopPropagation(), { passive: true }));
    // Above the keyboard of a phone, not behind it.
    const view = window.visualViewport;
    const lift = () => {
        const keys = Math.max(innerHeight - view.height - view.offsetTop, 0);
        panel.style.setProperty('--keys', `${keys > 60 ? keys : 0}px`);
        panel.style.setProperty('--view', `${view.height}px`);
    };
    if (view) { view.addEventListener('resize', lift); view.addEventListener('scroll', lift); lift(); }

    function open(start) {
        panel.hidden = false;
        button.classList.add('is-open');
        button.setAttribute('aria-expanded', 'true');
        requestAnimationFrame(() => panel.classList.add('is-open'));
        if (!log.childElementCount) say('Hello, I’m Chaos Bot, the AI guide to this site. Chaos happens to be my speciality. Ask me anything, and I can also write your enquiry with you or book you a call.', offersFor(['services', 'letter', 'book', 'tour']).map(item => ({ ...item, main: false })));
        if (start === 'book') book();
        if (!touch.matches) input.focus({ preventScroll: true });
        toEnd();
    }
    compact(false);
    return { open, close };
}
