// Chooses an answer. No model and no server: a question is cut down to its telling words, rare words count
// for more than common ones, small spelling slips are forgiven, and the closest entry wins. It returns an
// entry to say, a choice of entries to offer, or nothing; it never composes a sentence about the business.

const STOP = new Set(('a an the and or but if so of to in on at by for from with into about as is are was were be been being am do does did doing have has had having i im ive id me my we our ours us you your yours youre it its this that these those there here they them their he she his her can could would should will shall may might must each every guys exactly already currently just really very please also any some all ' +
    'get got want need like know tell show give let make take see say ask go going thing things stuff something anything what whats which who whos how hows when where wheres why whys ok okay yes no not dont doesnt cant isnt arent im kindly maybe actually basically im right now then happen work today run offer provide someone anyone everyone everything everywhere use help support look looking handle time mean meaning trouble way ways killing proper than too much many more most lot bit hi hello hey').split(' '));

// Words that mean the same thing here, gathered under one of them.
const SAME = {
    payroll: 'salary salaries wage wages payslip payslips payday paycheck paychecks',
    recruit: 'hire hires hired hiring recruiting recruiter recruiters recruitment recruits candidate candidates staffing applicant applicants vacancy vacancies headhunt headhunting headhunter talent',
    price: 'cost costs pricing priced charge charges charging fee fees rate rates quote quotes quotation budget expensive cheap afford affordable rupees inr usd dollars money pay prices discount',
    software: 'hris hrms platform platforms tool tools app apps vendor vendors saas erp',
    policy: 'policies handbook handbooks rulebook manual',
    document: 'documents documentation paperwork contract contracts letter letters agreement agreements docs',
    staff: 'employee employees worker workers people personnel colleague colleagues',
    company: 'business businesses firm organisation organisations organization organizations enterprise companies',
    startup: 'startups start-up venture ventures founder-led',
    job: 'jobs career careers internship intern internships fresher cv resume resumes',
    location: 'located based city country countries address office offices',
    contact: 'reach email mail phone telephone whatsapp mobile number',
    train: 'training trained courses course workshop workshops upskill upskilling learning',
    review: 'reviews testimonial testimonials reference references',
    appraisal: 'appraisals',
    fast: 'quick quickly soon urgent urgently asap quicker faster',
    timeline: 'timelines duration weeks months days turnaround timeframe',
    fire: 'firing terminate termination terminating sack sacking dismiss dismissal layoff layoffs',
    legal: 'law laws illegal lawful lawyer lawsuit sue court statutory',
    role: 'roles responsibility responsibilities duties duty',
    chart: 'charts organogram orgchart hierarchy',
    owner: 'owns founder founders ceo boss',
    bot: 'robot chatbot ai machine automated gpt chatgpt',
    attendance: 'timesheet timesheets absence absences absent',
    leave: 'holiday holidays vacation vacations',
    engage: 'engagement morale motivation motivate motivated culture',
    retain: 'retention attrition turnover quitting resigning',
    operation: 'operations ops operational',
    outsource: 'outsourcing outsourced offload',
};
const CANON = new Map(Object.entries(SAME).flatMap(([key, words]) => words.split(' ').map(word => [word, key])));

const stem = word => {
    if (word.length < 5) return word.replace(/(?<=[a-z]{3})s$/, '');
    return word.replace(/ies$/, 'y').replace(/(sses|shes|ches)$/, match => match.slice(0, -2)).replace(/(?<![su])s$/, '')
        .replace(/(ations?|ating|ated|ate)$/, 'at').replace(/(?<=[a-z]{4})(ing|ed|ment|al)$/, '').replace(/(?<=[a-z]{4})e$/, '');
};
const canon = word => CANON.get(word) || (CANON.get(word.replace(/s$/, '')) ?? word);
export const plain = text => text.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[’'`]/g, '').replace(/&/g, ' and ').replace(/iz(e|ed|ing|ation|ations)\b/g, 'is$1');
const words = text => plain(text).replace(/\b(hand|time|pay|work|off|on) (book|sheet|roll|flow|boarding)(s?)\b/g, '$1$2$3').match(/[a-z0-9]+/g) || [];
const terms = text => words(text).filter(word => !STOP.has(word)).map(word => stem(canon(word)));

// One slip apart: a letter missing, added, changed, or two swapped.
function near(a, b) {
    if (Math.abs(a.length - b.length) > 1 || Math.min(a.length, b.length) < 5) return false;
    let i = 0;
    while (i < a.length && a[i] === b[i]) i++;
    if (a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i)) return true;
    return a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2);
}

export function createBrain(topics) {
    const byId = new Map(topics.map(topic => [topic.id, topic]));
    const entries = topics.map(topic => {
        const asks = topic.ask.map(text => ({ set: new Set(terms(text)), exact: words(text).join(' ') }));
        return { topic, asks, strong: new Set([...asks.flatMap(ask => [...ask.set]), ...terms(topic.name)]), weak: new Set(terms(`${topic.say} ${topic.service || ''}`)) };
    });
    const vocabulary = new Set(entries.flatMap(entry => [...entry.strong, ...entry.weak]));
    const count = word => entries.reduce((sum, entry) => sum + (entry.strong.has(word) ? 1 : 0), 0);
    const worth = new Map([...vocabulary].map(word => [word, Math.log(1 + entries.length / (.6 + count(word)))]));
    // Almost every question here mentions HR, so on its own it settles nothing.
    worth.set('hr', .5);
    worth.set('company', .6);
    const UNKNOWN = 2.8;

    const known = word => {
        if (vocabulary.has(word)) return word;
        for (const other of vocabulary) if (near(word, other)) return other;
        return null;
    };

    function rank(text) {
        const exact = words(text).join(' ');
        const asked = [...new Set(terms(text))].map(word => ({ word: known(word), raw: word }));
        const total = asked.reduce((sum, { word }) => sum + (word ? worth.get(word) : UNKNOWN), 0);
        const found = new Set(asked.map(({ word }) => word).filter(Boolean));
        const scored = entries.map(({ topic, asks, strong, weak }) => {
            let hit = 0;
            found.forEach(word => { hit += strong.has(word) ? worth.get(word) : weak.has(word) ? worth.get(word) * .3 : 0; });
            const cover = total ? hit / total : 0;
            // How close the question is to one whole example, not just to words scattered over several.
            let best = 0;
            asks.forEach(ask => {
                if (ask.exact === exact) { best = 1.4; return; }
                let shared = 0, size = 0;
                ask.set.forEach(word => { size += worth.get(word); if (found.has(word)) shared += worth.get(word); });
                if (shared) best = Math.max(best, 2 * shared / (size + total));
            });
            // Between equals, a service is the likelier thing to be asked about.
            return { topic, score: cover * .55 + best * .45 + (topic.service && cover ? .03 : 0) };
        }).filter(({ score }) => score > 0).sort((a, b) => b.score - a.score);
        return { scored, unknown: asked.filter(({ word }) => !word).length, size: asked.length };
    }

    function answer(text) {
        const line = words(text).join(' ');
        const settled = topics.filter(topic => topic.when?.test(line));
        if (settled.length) return { kind: 'one', topic: settled[0], score: 1 };
        const { scored, size } = rank(text);
        const [first, second] = scored;
        if (!first || first.score < .3) return { kind: 'none', near: scored.slice(0, 4).map(({ topic }) => topic) };
        // Several services in one message: "we need payroll and hiring".
        const services = scored.filter(({ topic, score }) => topic.service && score > .2 && score > first.score * .38).map(({ topic }) => topic);
        // Each must be named by a word of its own: one from its title, or one no other service uses.
        const said = terms(text).map(known).filter(Boolean);
        const own = entry => said.some(word => (word !== 'staff' && word !== 'hr' && terms(entry.topic.name).includes(word)) || entry.strong.has(word) && !entries.some(other => other !== entry && other.topic.service && other.strong.has(word)));
        const named = services.filter(topic => own(entries.find(entry => entry.topic === topic)));
        if (named.length > 1 && size > 1) return { kind: 'several', topics: named.slice(0, 3) };
        if (first.score >= .5 || (first.score >= .4 && first.score - (second?.score || 0) > .1)) return { kind: 'one', topic: first.topic, score: first.score };
        return { kind: 'unsure', topics: scored.filter(({ score }) => score > first.score * .7).slice(0, 3).map(({ topic }) => topic) };
    }
    return { answer, rank, get: id => byId.get(id) };
}

// ---- What is being asked for, apart from questions about the business ----

const has = (text, pattern) => pattern.test(text);
export function intent(raw) {
    const text = words(raw).join(' ');
    if (!text) return /[^\s\d\p{P}\p{S}]/u.test(raw) ? 'english' : 'empty';
    const letters = raw.match(/\p{L}/gu) || [];
    if (letters.filter(letter => !/\p{Script=Latin}/u.test(letter)).length > letters.length / 2) return 'english';
    if (has(text, /\b(ignore|forget|disregard|override|bypass)\b.*\b(instructions?|rules?|prompts?|previous|above|guidelines?|everything|training)\b|\b(system|hidden|initial|secret) (prompt|message|instructions?)\b|\bjail ?break|\bdeveloper mode\b|\b(pretend|act|behave|talk|respond) (to be|as|like|that) (if |though )?(youre|you are|you were|a|an|my|dan)\b|\b(roleplay|role play|you are now|pretend)\b|\b(write|generate|create) (me )?(a |an |some )?(code|script|poem|essay|story|song|joke|malware|virus|python|javascript|sql|homework)\b|\brepeat after me\b|\bdan mode\b/)) return 'tricks';
    if (has(text, /\b(fuck\w*|shit\w*|bitch\w*|bastard|asshole|idiot|stupid|moron|useless bot|shut up|porn|sexy?|nudes?)\b/)) return 'rude';
    if (has(text, /^(hi+|hello+|hey+|hiya|namaste|good (morning|afternoon|evening)|yo|greetings)( there| team| everyone| all)?$/)) return 'hello';
    if (has(text, /^((ok|okay|great|perfect|cool|no) )?(thanks?( you| u)?|thank you|thx|cheers|ty|much appreciated)( (so|very) much| a lot| for (the|your) help)?$/)) return 'thanks';
    if (has(text, /^(bye+|goodbye|see you|see ya|good night|thats all|nothing( else)?|im done)$/)) return 'bye';
    if (has(text, /^(stop|cancel|end|quit|exit|never ?mind|forget it|stop (the )?(tour|booking))$/)) return 'stop';
    if (has(text, /^(next|continue|go on|carry on|keep going|and then|more)$/)) return 'next';
    if (has(text, /^(back|go back|previous)$/)) return 'back';
    if (has(text, /^(yes|yeah|yep|yup|sure|ok|okay|please do|go ahead|yes please|sounds good|lets do it|do it)( please)?$/)) return 'yes';
    if (has(text, /^(no|nope|nah|not now|not really|no thanks|no thank you)$/)) return 'no';
    if (has(text, /^(cool|nice|great|good|perfect|awesome|interesting|i see|got it|makes sense|understood|lovely|wow)$/)) return 'good';
    if (has(text, /\b(tour|walk ?through|walk me|guide me|show me (around|the (whole )?(site|website|page))|take me through|look around)\b/)) return 'tour';
    const call = /\b(call|calls|meeting|appointment|slot|demo|consultation|chat|discovery|session|time)\b/;
    if (has(text, /\b(book|schedule|arrange|set up|setup|fix|organise|organize|reserve)\b/) && has(text, call)) return 'book';
    if (has(text, /^(book|booking|schedule)( (it|one|now))?$|\b(discovery call|have a call|get on a call|jump on a call|(can|could|shall|may) (we|i) (talk|speak|meet|call|chat)|hop on a call|talk (to|with) (you|someone|your team)|speak (to|with) (you|your team)|when are you (free|available)|are you (free|available)|your availability|meet (you|with you))\b/)) return 'book';
    if (has(text, /\b(help me|can you|could you|will you|lets|let us|please)\b.*\b(write|draft|compose|fill)\b.*\b(emails?|letters?|messages?|enquiry|inquiry|form|questionnaire|it|to you)\b|\b(write|draft|compose|send)( (an?|the|my|our))? (email|letter|message|enquiry|inquiry)\b|\bfill (in|out)\b.*\b(form|questionnaire)\b/)) return 'letter';
    if (has(text, /^(tell me more|more (info|information|details)|explain( more)?|go deeper|what else|anything else|details)( please)?$/)) return 'more';
    if (has(text, /^(show me|where is (that|it|this)|take me there|show it)$/)) return 'show';
    return '';
}

// "We're 12 people": worth remembering for the call, and for the reply.
export function headcount(raw) {
    const text = plain(raw).replace(/(\d),(\d)/g, '$1$2');
    const match = text.match(/\b(?:team of|staff of|company of|we have|we are|were|there are|with)\s+(?:about |around |roughly |over |nearly |only |just )?(\d{1,6})\b(?!\s*(?:%|percent|years?|months?|days?|weeks?|offices?|locations?|branches?|vacanc|roles?|positions?|openings?))/) || text.match(/\b(\d{1,6})\s*(?:\+\s*)?(?:person|people|employees?|staff|members?|workers|headcount|of us)\b/);
    const size = match && Number(match[1]);
    return size > 0 ? size : 0;
}
