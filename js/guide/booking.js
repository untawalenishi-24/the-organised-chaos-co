// Arranging the introductory call, one question at a time. The free times come from Cal.com, and the call is
// booked there only after the visitor has seen everything and pressed Confirm. If Cal.com cannot be
// reached, the same answers become an email asking for the call.

const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const PARTS = ['Morning', 'Afternoon', 'Evening'];
const HOME = 'Asia/Kolkata';
const AHEAD = 21;
const zone = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || HOME; } catch { return HOME; } };
const there = zone() === 'Asia/Calcutta' ? HOME : zone();
const day = date => date.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: there });
const shortDay = date => date.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: there });
const clock = date => date.toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: there }).replace(/\s?([ap])m/i, (_, half) => ` ${half.toLowerCase()}m`);
const zoneName = there === HOME ? 'India time' : 'your time';
const EMAIL = /^[^\s@<>,;:"]{1,64}@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/i;
const clean = (text, size) => text.replace(/[\u0000-\u001f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, size);

// "Tuesday", "tomorrow", "the 18th": the matching day among those on offer.
function findDay(text, days) {
    const low = text.toLowerCase();
    if (/\b(any|whenever|earliest|first|soonest|asap)\b/.test(low)) return days[0];
    const after = low.includes('day after tomorrow') ? 2 : low.includes('tomorrow') ? 1 : low.includes('today') ? 0 : -1;
    if (after >= 0) { const wanted = shortDay(new Date(Date.now() + after * 864e5)); return days.find(item => item.short === wanted) || null; }
    const named = DAYS.findIndex(name => new RegExp(`\\b${name.slice(0, 3)}(${name.slice(3)}|s|rs|nes)?\\b`).test(low));
    if (named >= 0) return days.find(item => item.long.toLowerCase().startsWith(DAYS[named])) || null;
    const date = low.match(/\b(\d{1,2})(st|nd|rd|th)\b|\b(\d{1,2}) (?=jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/);
    return date ? days.find(item => Number(item.short.match(/\d+/)[0]) === Number(date[1] || date[3])) || null : undefined;
}
// "3", "3:30 pm", "15:00", "morning": the nearest free time that day.
function findTime(text, slots) {
    const low = text.toLowerCase();
    const minutes = slot => { const [h, m] = slot.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: there }).split(':').map(Number); return h * 60 + m; };
    if (/\b(any|whenever|earliest|first)\b/.test(low)) return { exact: slots[0] };
    const part = low.match(/\b(morning|afternoon|evening)\b/);
    if (part) return { exact: null, some: slots.filter(slot => { const at = minutes(slot); return part[1] === 'morning' ? at < 720 : part[1] === 'afternoon' ? at >= 720 && at < 1020 : at >= 1020; }) };
    const match = low.match(/\b(?:at |around |by )?(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm|a\.m|p\.m)?(?!\d|st|nd|rd|th)/);
    if (!match) return null;
    let hour = Number(match[1]);
    if (hour > 23) return null;
    const half = match[3]?.[0];
    if (half === 'p' && hour < 12) hour += 12;
    if (half === 'a' && hour === 12) hour = 0;
    if (!half && hour < 8) hour += 12;
    const wanted = hour * 60 + Number(match[2] || 0);
    const sorted = [...slots].sort((a, b) => Math.abs(minutes(a) - wanted) - Math.abs(minutes(b) - wanted));
    return minutes(sorted[0]) === wanted ? { exact: sorted[0] } : { exact: null, some: sorted.slice(0, 3).sort((a, b) => a - b) };
}

export function createBooking({ el, figures, say, hint, pause, email, calendar, notes, done, after }) {
    const call = { day: null, slot: null, part: '', name: '', email: '', company: '', about: '' };
    let step = '', days = [], live = false, over = false, sending = false;
    const finish = () => { over = true; hint(); done(); };
    const skip = run => ({ label: 'Skip this', run });

    // The next working days, for when there is no calendar to ask.
    function ordinary() {
        const list = [];
        for (let ahead = 1; list.length < 5; ahead++) {
            const date = new Date(Date.now() + ahead * 864e5);
            if (![0, 6].includes(date.getDay())) list.push({ long: day(date), short: shortDay(date), slots: [] });
        }
        return list;
    }
    const page = calendar ? `https://cal.com/${calendar.username}/${calendar.event}` : '';
    const ask = (path, version, options = {}) => fetch(`${calendar.api}/${path}`, { ...options, headers: { 'cal-api-version': version, ...options.headers }, signal: AbortSignal.timeout?.(15000) });
    async function slots() {
        const date = ahead => new Date(Date.now() + ahead * 864e5).toISOString().slice(0, 10);
        const query = new URLSearchParams({ username: calendar.username, eventTypeSlug: calendar.event, start: date(0), end: date(AHEAD), timeZone: there });
        const response = await ask(`slots?${query}`, '2024-09-04');
        const { status, data } = await response.json();
        if (status !== 'success') throw new Error('no times');
        const groups = new Map();
        Object.values(data).flat().map(slot => new Date(slot.start)).filter(time => time > new Date()).sort((a, b) => a - b).forEach(time => {
            const short = shortDay(time);
            if (!groups.has(short)) groups.set(short, { long: day(time), short, slots: [] });
            groups.get(short).slots.push(time);
        });
        return [...groups.values()];
    }

    async function begin() {
        step = 'wait';
        if (calendar) {
            pause(true);
            try { days = await slots(); live = days.length > 0; } catch { live = false; }
            if (over) return;
            pause(false);
        }
        if (!live) days = ordinary();
        askDay(live ? `The introductory call takes ${calendar.minutes} minutes, over video. Which day suits you?` : 'Let’s set up an introductory call. I’ll put your request together and you send it by email. Which day would suit you?');
    }
    function askDay(text = 'Which day suits you?') {
        step = 'day';
        hint('Pick a day, or type one');
        say(text, days.slice(0, 5).map(item => ({ label: item.short, run: () => pickDay(item) })));
    }
    function pickDay(item) { call.day = item; askTime(); }
    function askTime(some = null, text = '') {
        step = 'time';
        hint('Pick a time, or type one');
        if (!live) { say(`${call.day.long}. What time of day is best?`, PARTS.map(part => ({ label: part, run: () => { call.part = part.toLowerCase(); askName(); } }))); return; }
        const list = some?.length ? some : call.day.slots;
        // Too many to show at once: spread evenly over the day. Any other can still be typed.
        const shown = list.length <= 8 ? list : Array.from({ length: 8 }, (_, index) => list[Math.round(index * (list.length - 1) / 7)]);
        say(text || `What time suits you on ${call.day.long}? These are free (${zoneName}).`, [...shown.map(slot => ({ label: clock(slot), run: () => { call.slot = slot; askName(); } })), { label: 'Another day', run: () => askDay() }]);
    }
    function askName() {
        if (call.name) { review(); return; }
        step = 'name';
        hint('Your name');
        say(`${live ? `${clock(call.slot)} on ${call.day.long}.` : 'Good.'} What’s your name?`);
    }
    function askEmail(text = `Thanks, ${call.name.split(' ')[0]}. What’s your email address? We’ll send the calendar invitation and video link there.`) { step = 'email'; hint('Your email address', 'email'); say(text); }
    function askCompany() { step = 'company'; hint('Your company’s name'); say('What’s your company called?', [skip(askAbout)]); }
    function askAbout() {
        step = 'about';
        hint('What the call is about');
        const guess = notes.needs.slice(0, 4).join(', ');
        say('What would you like to talk about on the call? A few words are enough. Please leave out personal details about employees.', [...(guess ? [{ label: guess, run: () => { call.about = guess; review(); } }] : []), skip(review)]);
    }
    function review(text = '') {
        step = 'review';
        hint();
        const rows = [['When', live ? `${call.day.long}, ${clock(call.slot)}, ${zoneName}` : `${call.day.long}, ${call.part}`], ['Name', call.name], live && ['Email', call.email], call.company && ['Company', call.company], notes.size && ['Team', `${notes.size} people`], call.about && ['About', call.about]].filter(Boolean);
        const list = el('dl', 'guide-review');
        rows.forEach(([name, value]) => { const row = el('div'); row.append(el('dt', '', name), name === 'Email' ? el('dd', '', value) : figures(el('dd'), value)); list.append(row); });
        const change = { label: 'Change the time', run: () => askDay() };
        const leave = { label: 'Cancel', run: () => { finish(); say('No problem, nothing was booked.', after()); } };
        if (live) { say(text || 'Is everything right? Press Confirm the call to book it.', [{ label: 'Confirm the call', main: true, run: confirm }, change, leave], list); return; }
        const subject = encodeURIComponent(`Call request from ${call.name}`);
        const body = encodeURIComponent(`Hello,\r\n\r\nI’d like to book an introductory call.\r\n\r\n${rows.map(([name, value]) => `${name}: ${value}`).join('\r\n')}\r\n`);
        const sent = () => { finish(); say('Your email should be open now. Send it, and the call is confirmed once we reply.', after()); };
        say(text || 'Here’s your request. Open it as an email and press send. The call is confirmed once we reply.', [{ label: 'Open the email', main: true, href: `mailto:${email}?subject=${subject}&body=${body}`, run: () => setTimeout(sent, 600) }, { label: 'Use Gmail instead', href: `https://mail.google.com/mail/?view=cm&fs=1&to=${email}&su=${subject}&body=${body}`, out: true, run: () => setTimeout(sent, 600) }, change, leave], list);
    }
    async function confirm() {
        if (sending) return;
        sending = true;
        step = 'wait';
        pause(true);
        let booked = null, reason = '';
        try {
            const notes_ = [call.company && `Company: ${call.company}`, notes.size && `Team: ${notes.size} people`, call.about && `About: ${call.about}`, 'Booked through the website chat.'].filter(Boolean).join('\n');
            const response = await ask('bookings', '2026-02-25', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({
                username: calendar.username, eventTypeSlug: calendar.event, start: call.slot.toISOString(),
                attendee: { name: call.name, email: call.email, timeZone: there }, bookingFieldsResponses: { notes: notes_ },
            }) });
            const result = await response.json();
            if (result.status === 'success') booked = result.data; else reason = String(result.error?.message || '');
        } catch { /* told below */ }
        sending = false;
        if (over) return;
        pause(false);
        const when = `${call.day.long}, ${clock(call.slot)}, ${zoneName}`;
        if (booked?.status === 'accepted') { finish(); say(`Booked: ${when}. The invitation is on its way to ${call.email}, with the link for the call.`, after()); return; }
        if (booked) { finish(); say(`Your request for ${when} is in. You’ll get an email at ${call.email} as soon as it’s confirmed.`, after()); return; }
        if (/not available|no longer|already (has|booked|been)|conflict|unavailable|past/i.test(reason)) {
            try { days = await slots(); } catch { /* keep the list */ }
            call.slot = null;
            if (days.length) { askDay('Someone has just taken that time. Which day suits you?'); return; }
        }
        finish();
        // Never claim a booking that may not have happened.
        say('I couldn’t confirm that booking, so please don’t count on it. You can pick the time on our booking page instead.', [{ label: 'Open the booking page', main: true, href: page, out: true }, ...after()]);
    }

    // A typed answer. False when it does not answer the question that was asked.
    function take(text, wish) {
        const asks = /\?\s*$/.test(text) || /^(what|who|how|why|where|do you|can you|is it|are you)\b/i.test(text);
        if (step === 'wait') return true;
        if (step === 'day' || step === 'time') {
            const found = findDay(text, days);
            if (found === null) { askDay('That day isn’t open. Would one of these work?'); return true; }
            if (found) {
                call.day = found;
                const time = live ? findTime(text.replace(/\b\d{1,2}(st|nd|rd|th)\b/g, ''), found.slots) : null;
                if (time?.exact && !/\b(any|whenever|earliest|first|soonest|asap)\b/i.test(text)) { call.slot = time.exact; askName(); } else askTime(time?.some, time?.some?.length ? `The nearest free times on ${found.long}, in ${zoneName}.` : '');
                return true;
            }
            if (step === 'day') return false;
            if (!live) { const part = text.toLowerCase().match(/\b(morning|afternoon|evening)\b/)?.[1] || (/\d/.test(text) ? clean(text, 40) : ''); if (!part) return false; call.part = part; askName(); return true; }
            const time = findTime(text, call.day.slots);
            if (!time) return false;
            if (time.exact) { call.slot = time.exact; askName(); } else askTime(time.some, time.some.length ? `Not that one, but these are close, in ${zoneName}.` : 'Nothing is free then. These times are.');
            return true;
        }
        if (step === 'review') {
            if (wish === 'yes') { if (live) confirm(); else review('Press Open the email below, then send it.'); return true; }
            return false;
        }
        if (asks) return false;
        if (step === 'name') {
            const name = clean(text.replace(/^(hi|hello)[, ]+/i, '').replace(/^(my name is|my names|i am|i['’]?m|it['’]?s|this is|name is)\s+/i, ''), 60);
            if (!/\p{L}/u.test(name) || /https?:|www\.|@/.test(name)) { say('I need a name for the booking. What’s your name?'); return true; }
            call.name = name;
            if (live) askEmail(); else askCompany();
            return true;
        }
        if (step === 'email') {
            const found = text.match(/[^\s<>,;:"]+@[^\s<>,;:"]+/)?.[0].replace(/[.)]+$/, '') || '';
            if (!EMAIL.test(found)) { askEmail('That email address looks incomplete. Please type it again, like name@company.com.'); return true; }
            call.email = found;
            askCompany();
            return true;
        }
        if (step === 'company') { if (wish !== 'no') call.company = clean(text, 80); askAbout(); return true; }
        if (step === 'about') { if (wish !== 'no') call.about = clean(text, 300); review(); return true; }
        return false;
    }
    function again(lost = false) {
        const first = lost ? 'I didn’t follow that. ' : 'Back to your call. ';
        ({ day: () => askDay(`${first}Which day suits you?`), time: () => askTime(null, live ? `${first}These times are free on ${call.day.long}.` : ''), name: () => say(`${first}What’s your name?`), email: () => askEmail(`${first}What’s your email address?`), company: askCompany, about: askAbout, review: () => review(`${first}Here’s what I have.`) })[step]?.();
    }
    return { begin, take, again, canStop: () => step === 'review' || step === 'day' };
}
