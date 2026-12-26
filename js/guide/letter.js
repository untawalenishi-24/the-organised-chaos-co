// Writing to us together. Chaos Bot asks the questionnaire's questions one at a time and fills in the real
// form on the page as the answers come, so the visitor watches the letter rise from its envelope. At the
// end the finished email opens in their own mail app (or Gmail) for them to send: nothing is sent by the site.

const clean = (text, size) => text.replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, size);
const SIZES = ['1 to 10', '11 to 50', '51 to 200', 'More than 200'];
const TRADES = ['Retail', 'Hospitality', 'Technology', 'Healthcare', 'Manufacturing', 'Professional services'];
// What the visitor asked about in the chat, matched to the questionnaire's own choices.
const FROM_NEEDS = { 'Organisational Architecture': 'Organisational structure and roles', 'Performance Architecture': 'Performance and KPIs', 'Organisational Infrastructure': 'Policies and processes' };
const WORDS = [
    [/\b(structur\w*|roles?|org\w*|reporting|hierarch\w*|job descriptions?)\b/, 'Organisational structure and roles'],
    [/\b(grad(e|es|ing)|pay|salar\w*|compensation|bands?)\b/, 'Job grading and pay bands'],
    [/\b(performance|kpis?|kras?|apprais\w*|reviews?|progression|development)\b/, 'Performance and KPIs'],
    [/\b(polic\w*|process\w*|sops?|handbooks?|onboarding|lifecycle|scratch)\b/, 'Policies and processes'],
    [/\b(software|hris|hrms|systems?|tools?)\b/, 'HR systems'],
    [/\b(payroll|admin\w*|attendance|day to day|records)\b/, 'Payroll and HR admin'],
    [/\b(hir\w*|recruit\w*|candidates?|vacanc\w*|talent)\b/, 'Hiring'],
    [/\b(not sure|unsure|dont know|no idea)\b/, 'Not sure yet'],
];

export function createLetter({ el, figures, say, hint, travel, unfold, notes, done, after, onward }) {
    const form = document.querySelector('.enquiry-form');
    const letterbox = document.querySelector('.letter');
    const field = name => form.elements[name];
    const boxes = name => [...form.querySelectorAll(`input[name="${name}"]`)];
    let step = '', back = false, over = false;
    const finish = () => { over = true; hint(); done(); };
    const skip = run => ({ label: 'Skip this', run });

    // Writing on the page: the form's own listener redraws the letter.
    function put(name, value) {
        const input = field(name);
        if (input) input.value = value;
        form.dispatchEvent(new Event('input', { bubbles: true }));
        if (input?.type !== 'hidden') show(input);
    }
    function tick(name, value, on) {
        const box = boxes(name).find(item => item.value === value);
        if (!box) return;
        box.checked = on;
        form.dispatchEvent(new Event('input', { bubbles: true }));
    }
    const chosen = name => boxes(name).filter(item => item.checked).map(item => item.value);
    const current = name => clean(String(field(name)?.value || ''), 300);

    // The question being answered stays in sight, above the conversation and below the header.
    function show(node) {
        const target = node?.closest?.('.field') || node;
        if (!target?.getBoundingClientRect) return;
        form.querySelectorAll('.guide-mark').forEach(node => node.classList.remove('guide-mark'));
        void target.offsetWidth;
        target.classList.add('guide-mark');
        setTimeout(() => target.classList.remove('guide-mark'), 5200);
        requestAnimationFrame(() => requestAnimationFrame(() => {
            const box = target.getBoundingClientRect();
            const chat = document.querySelector('.guide')?.getBoundingClientRect();
            const header = document.querySelector('.site-header')?.getBoundingClientRect().bottom || 0;
            const covered = chat && box.right > chat.left && box.left < chat.right ? box.bottom - (chat.top - 16) : 0;
            const shift = covered > 0 ? Math.min(covered, box.top - header - 16) : box.top < header + 16 ? box.top - header - 24 : 0;
            if (Math.abs(shift) > 2) window.scrollBy({ top: shift, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
        }));
    }

    const ORDER = ['company', 'industry', 'size', 'support', 'engagement', 'details', 'name'];
    function next(from) {
        if (back) { back = false; review(); return; }
        const at = ORDER.indexOf(from) + 1;
        const ask = { company: askCompany, industry: askIndustry, size: askSize, support: askSupport, engagement: askEngagement, details: askDetails, name: askName }[ORDER[at]];
        if (ask) ask(); else review();
    }
    const keep = name => current(name) ? [{ label: `Keep “${current(name).slice(0, 40)}”`, run: () => next(step) }] : [];

    function begin() {
        travel({ at: '#enquiry' });
        say('Splendid. I’ll ask a few short questions and fill in our questionnaire as we go, so you can watch your letter take shape. Skip anything you like.');
        setTimeout(() => { if (!over) askCompany(); }, 700);
    }
    function askCompany() {
        step = 'company';
        hint('Your company’s name');
        say(back ? 'What’s your company called?' : 'First, what’s your company called?', [...keep('Company'), skip(() => next('company'))]);
        show(field('Company'));
    }
    function askIndustry() {
        step = 'industry';
        hint('Your industry');
        say('And what line of work are you in? Pick one or type your own.', [...keep('Industry'), ...TRADES.map(trade => ({ label: trade, run: () => { put('Industry', trade); next('industry'); } })), skip(() => next('industry'))]);
        show(field('Industry'));
    }
    function askSize() {
        step = 'size';
        hint('Number of people', 'numeric');
        const known = notes.size ? [{ label: `${notes.size} people`, main: true, run: () => { put('Employees', String(notes.size)); next('size'); } }] : [];
        say('Roughly how many people work with you?', [...keep('Employees'), ...known, ...SIZES.map(size => ({ label: size, run: () => { put('Employees', size); next('size'); } })), skip(() => next('size'))]);
        show(field('Employees'));
    }
    function askSupport() {
        step = 'support';
        hint('Or type it in your own words');
        // What they already asked about in the chat is ticked for them.
        if (!chosen('Support').length) notes.needs.map(need => FROM_NEEDS[need]).filter(Boolean).forEach(value => tick('Support', value, true));
        const options = boxes('Support').map(box => ({ label: box.value, toggle: true, on: box.checked, run: on => tick('Support', box.value, on) }));
        say(`What would you like help with? Choose as many as you like${chosen('Support').length ? ' (I’ve ticked what you mentioned)' : ''}, then press Done.`, [...options, { label: 'Done', main: true, silent: true, run: () => next('support') }]);
        show(boxes('Support')[0]);
    }
    function askEngagement() {
        step = 'engagement';
        hint();
        say('Would that be a one-time project, or ongoing support?', [...boxes('Engagement').map(box => ({ label: box.value, run: () => { boxes('Engagement').forEach(item => { item.checked = item === box; }); form.dispatchEvent(new Event('input', { bubbles: true })); next('engagement'); } })), skip(() => next('engagement'))]);
        show(boxes('Engagement')[0]);
    }
    function askDetails() {
        step = 'details';
        hint('A sentence or two');
        // Something they told the chat earlier, offered back as a start.
        const earlier = notes.asked.filter(text => text.length > 24 && !/^(what|who|how|why|where|when|do|does|can|could|is|are)\b|\?$/i.test(text.trim())).at(-1);
        say('In a sentence or two, what’s happening right now? This becomes the heart of your letter. Please leave out personal details about employees.', [...keep('Details'), ...(earlier ? [{ label: `Use “${clean(earlier, 60)}${earlier.length > 60 ? '…' : ''}”`, run: () => { put('Details', clean(earlier, 600)); next('details'); } }] : []), skip(() => next('details'))]);
        show(field('Details'));
    }
    function askName() {
        step = 'name';
        hint('Your name');
        say('Lastly, how shall we sign it? Your name, please.', [...keep('Name'), skip(() => next('name'))]);
    }

    function review(text = '') {
        step = 'review';
        hint();
        const draft = window.enquiry?.draft();
        if (!draft || draft.empty) {
            say('There’s nothing in the letter yet. Shall we start again?', [{ label: 'Start again', main: true, run: askCompany }, { label: 'Not now', run: cancel }]);
            return;
        }
        // Where the envelope shows, it stays in view; on smaller screens the letter gets the whole chat.
        if (matchMedia('(min-width: 900px)').matches) travel({ at: '#enquiry' }); else unfold();
        const list = el('dl', 'guide-review');
        const SHORT = { 'Employee headcount, roughly': 'Team', 'Support needed': 'Help with', 'One-time or ongoing': 'Work' };
        draft.rows.forEach(([long, value]) => {
            const name = SHORT[long] || long; const row = el('div'); row.append(el('dt', '', name), figures(el('dd'), value)); list.append(row);
        });
        const sent = () => setTimeout(() => {
            window.enquiry.seal();
            finish();
            say('Sealed. Your email should be open now; press send and it goes straight to a real person. Would you like to book a call as well?', [{ label: 'Book a call', main: true, run: () => onward('book') }, ...after()]);
        }, 500);
        say(text || 'Here’s your letter. Read it over, and when you’re happy I’ll open it in your email, ready to send.', [
            { label: 'Open the email', main: true, href: draft.mailto, run: sent },
            { label: 'Use Gmail instead', href: draft.gmail, out: true, run: sent },
            { label: 'Change something', run: change },
            { label: 'Cancel', run: cancel },
        ], list);
    }
    function change() {
        step = 'change';
        const parts = [['Company', askCompany], ['Industry', askIndustry], ['Team size', askSize], ['Help with', askSupport], ['Project or ongoing', askEngagement], ['Details', askDetails], ['Your name', askName]];
        say('What would you like to change?', [...parts.map(([label, run]) => ({ label, run: () => { back = true; run(); } })), { label: 'Nothing, it’s fine', silent: true, run: () => review() }]);
    }
    function cancel() { finish(); say('No problem, nothing was sent. What you filled in stays on the page, should you change your mind.', after()); }

    // A typed answer. False when it does not answer the question that was asked.
    function take(text, wish) {
        const low = text.toLowerCase().replace(/[’']/g, '');
        const asks = /\?\s*$/.test(text) || /^(what|who|how|why|where|do you|can you|is it|are you)\b/i.test(text);
        if (step === 'review') { if (wish === 'yes') { review('Press Open the email below, and it’s ready to send.'); return true; } return false; }
        if (step === 'change') return false;
        if (asks) return false;
        const skipped = wish === 'no' || /^(skip|pass|rather not|prefer not|none)\b/.test(low);
        if (step === 'company') { if (!skipped) put('Company', clean(text.replace(/^(its|it is|we are|were|our company is|the company is|company is)\s+/i, ''), 80)); next('company'); return true; }
        if (step === 'industry') { if (!skipped) put('Industry', clean(text.replace(/^(we are in|were in|we do|its|it is|in)\s+/i, ''), 60)); next('industry'); return true; }
        if (step === 'size') { if (!skipped) put('Employees', clean(text.match(/\d[\d,]*(\s*(to|-)\s*\d+)?/)?.[0] || text, 30)); next('size'); return true; }
        if (step === 'support') {
            if (skipped || wish === 'yes' || /^(done|thats (all|it)|finished|next)\b/.test(low)) { next('support'); return true; }
            const found = WORDS.filter(([pattern]) => pattern.test(low)).map(([, value]) => value);
            if (!found.length) return false;
            found.forEach(value => tick('Support', value, true));
            askSupport();
            return true;
        }
        if (step === 'engagement') {
            const value = /\b(one ?time|once|project|one off)\b/.test(low) ? 'One-time project' : /\b(ongoing|monthly|retainer|regular|long term)\b/.test(low) ? 'Ongoing support' : /\b(not sure|unsure|dont know|either|both)\b/.test(low) ? 'Not sure yet' : '';
            if (!value && !skipped) return false;
            boxes('Engagement').forEach(item => { item.checked = item.value === value; });
            form.dispatchEvent(new Event('input', { bubbles: true }));
            next('engagement');
            return true;
        }
        if (step === 'details') { if (!skipped) put('Details', clean(text, 600)); next('details'); return true; }
        if (step === 'name') {
            const name = clean(text.replace(/^(hi|hello)[, ]+/i, '').replace(/^(my name is|my names|i am|i['’]?m|it['’]?s|this is|name is)\s+/i, ''), 60);
            if (!skipped && (!/\p{L}/u.test(name) || /https?:|www\.|@/.test(name))) { say('Just a name will do. How shall we sign it?', [skip(() => next('name'))]); return true; }
            if (!skipped) put('Name', name);
            next('name');
            return true;
        }
        return false;
    }
    function again(lost = false) {
        const lead = lost ? 'I didn’t quite follow. ' : 'Back to your letter. ';
        if (step === 'review') { review(`${lead}Here it is.`); return; }
        if (step === 'change') { change(); return; }
        if (lost) say('I didn’t quite follow, so let me ask again.');
        ({ company: askCompany, industry: askIndustry, size: askSize, support: askSupport, engagement: askEngagement, details: askDetails, name: askName })[step]?.();
    }
    return { begin, take, again, canStop: () => true };
}
