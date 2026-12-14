// Everything the guide can say. Each entry answers one thing, in the site's own words, and points at the
// part of the page it comes from. The guide never writes an answer of its own: it chooses one of these.
//   at     where on the page the answer lives (a CSS selector)
//   mark   the one item there to light up, when the answer is about a single item
//   ask    ways a visitor might put it; only their words matter, not the sentence
//   say    the answer
//   next   what to offer afterwards (other entries' names, or 'book', 'tour', 'write')
//   when   wordings that settle it at once, whatever else is in the sentence
// Facts the site does not state (prices, the founder's name, opening hours) are answered as not stated.

const service = (id, name, title, ask, say, next) => ({ id, name, service: title, at: `#${id}`, mark: `#${id}`, ask, say, next });

export const TOPICS = [
    { id: 'about', when: /\bwhat\b.*\b(do you|you guys|you all|you)\b.*\bdo$|^how (can|could|do|would) you help( me| us| my business| my company)?$|^what (can|do) you help with$/, name: 'What you do', at: '#home', ask: ['what do you do', 'what is the organised chaos co', 'who are you', 'tell me about your company', 'what is this business', 'what is this website about', 'how can you help me', 'what can you help with'],
        say: 'We’re a boutique HR and business operations consultancy. We help growing businesses build, organise and manage their people functions without a full-time in-house HR department.', next: ['services', 'models', 'tour'] },
    { id: 'problem', when: /\b(do|does|would|why) (we|i|my|a|our|you|it|an?y?)\b.*\b(really |even |actually )?need (an )?hr\b/, name: 'The problem you solve', at: '#problem', ask: ['why would I need hr', 'do I need an hr department', 'what problem do you solve', 'why hire you', 'everything is a mess', 'we are overwhelmed', 'too much admin', 'i spend too much time on administration', 'things are chaotic'],
        say: 'You don’t necessarily need an HR department. You do need the right HR infrastructure: paperwork, payroll, roles, recruitment and policies that don’t all land on the owner’s desk.', next: ['services', 'steps', 'contact'] },
    { id: 'services', name: 'Your services', at: '#services', ask: ['what services do you offer', 'list of services', 'what do you provide', 'your offerings', 'show me your services', 'explain your modules', 'what hr services are there'],
        say: 'There are six: HR foundations, organisational design, payroll and administration, recruitment, people development, and HR systems. Take one on its own or combine several.', next: ['hr-foundations', 'payroll', 'recruitment', 'models'] },
    { id: 'steps', name: 'How it works', at: '#steps', ask: ['how does it work in short', 'assess build manage', 'what are the three steps', 'overview of how you work'],
        say: 'In short: we assess what needs attention first, build your structures, policies and systems, then manage the HR functions you choose on a recurring basis.', next: ['models', 'process', 'contact'] },

    service('hr-foundations', 'HR foundations', 'HR Foundations & Infrastructure', ['hr policies', 'employee handbook', 'employment contracts', 'offer letters', 'employment documentation', 'set up hr from scratch', 'we have no hr', 'we have no policies', 'leave policy', 'onboarding new employees', 'exit process', 'employee lifecycle', 'start hr function', 'hr foundations', 'first employee paperwork', 'compliance documents'],
        'HR Foundations & Infrastructure sets up the essentials: policies and handbooks, employment documentation, onboarding and exit processes, and leave and attendance structures. It’s how you build your HR function from scratch.', ['build', 'who-startups', 'contact']),
    service('organisational-design', 'Organisational design', 'Organisational Design & Structuring', ['organisation chart', 'org structure', 'job descriptions', 'roles and responsibilities unclear', 'nobody knows who does what', 'job titles', 'grading', 'salary bands', 'compensation structure', 'workforce planning', 'restructuring the company', 'reporting lines', 'organisational design', 'define roles'],
        'Organisational Design & Structuring brings clarity to teams and roles: organisation charts, job descriptions and role mapping, titles and grades, salary bands and workforce planning.', ['who-established', 'process', 'contact']),
    service('payroll', 'Payroll and administration', 'Payroll & HR Administration', ['payroll', 'run payroll', 'paying salaries', 'attendance tracking', 'leave administration', 'employee records', 'hr administration', 'monthly hr reports', 'joining formalities', 'do you handle payroll', 'outsource payroll', 'late salaries'],
        'Payroll & HR Administration keeps the workforce running: payroll coordination, employee records, attendance and leave, joining and exit formalities, and monthly HR reporting. The administration, without the additional headcount.', ['manage', 'price', 'contact']),
    service('recruitment', 'Recruitment', 'Talent Acquisition & Recruitment', ['help us hire', 'recruitment', 'find candidates', 'hiring staff', 'interviews', 'screening candidates', 'talent acquisition', 'we need to hire people', 'sourcing', 'hiring process', 'fill a vacancy', 'recruiting is inconsistent', 'headhunting', 'employ someone new'],
        'Talent Acquisition & Recruitment covers recruitment planning, sourcing and screening candidates, coordinating interviews, and selection and offers. We also build the hiring process itself, so it works the same way every time.', ['manage', 'who-growing', 'contact']),
    service('people-development', 'People development', 'People Development & Performance', ['performance management', 'appraisals', 'performance reviews', 'kpi', 'kra', 'okr goals', 'training staff', 'learning and development', 'employee engagement', 'engagement survey', 'staff morale', 'people keep leaving', 'retention', 'motivate the team', 'underperforming employee', 'feedback system'],
        'People Development & Performance builds the systems that help people grow: performance management, KPIs and KRAs, appraisal frameworks, learning and development, and employee engagement.', ['process', 'who-growing', 'contact']),
    service('hr-systems', 'HR systems', 'HR Systems & Business Operations', ['hr systems', 'business operations', 'sop', 'standard operating procedures', 'workflows', 'automate hr', 'hr dashboard', 'employee data migration', 'move data to new system', 'spreadsheets everywhere', 'improve operations', 'reporting dashboards'],
        'HR Systems & Business Operations finds the right technology and smooths the everyday: choosing and setting up an HRIS, moving employee data, workflows and SOPs, and HR dashboards.', ['hris', 'advise', 'contact']),
    { id: 'hris', name: 'Choosing HR software', at: '#hris', ask: ['which hr software should I use', 'hris', 'choose hr software', 'recommend hr platform', 'hrms', 'compare hr tools', 'software vendor demos', 'are you independent', 'do you sell software', 'implementation of hr software', 'best hr software', 'keka', 'zoho people', 'darwinbox', 'greythr', 'bamboohr'],
        say: 'We help you find the right HR software, not just implement it. Selection is independent: we assess your requirements, research and compare platforms, coordinate demonstrations and recommend the best fit. We can then set it up and run it.', next: ['hr-systems', 'advise', 'contact'] },

    { id: 'models', name: 'Ways to work together', at: '#how-we-work', ask: ['how can we work together', 'engagement models', 'ways to engage', 'do I have to take everything', 'can I pick one service', 'project or retainer', 'modular', 'just one thing', 'sign a contract', 'minimum commitment', 'start small', 'flexible engagement', 'build manage advise'],
        say: 'You don’t need to engage us for everything. Build is a one-off project, Manage is ongoing support, and Advise is specialist guidance. Start with what you need today and expand as you grow.', next: ['build', 'manage', 'advise', 'price'] },
    { id: 'build', name: 'Build', at: '#how-we-work', mark: '.model:nth-child(1)', ask: ['one time project', 'project based work', 'build and hand over', 'set it up and we run it', 'one off'],
        say: 'Build is for businesses that need the foundations. We design, develop and implement your HR structures, policies and systems as a one-time project, and can hand them over for your team to run.', next: ['manage', 'price', 'contact'] },
    { id: 'manage', name: 'Manage', at: '#how-we-work', mark: '.model:nth-child(2)', ask: ['ongoing support', 'monthly retainer', 'retainers', 'stay on after the project ends', 'outsource hr', 'run our hr for us', 'part time hr manager', 'fractional hr', 'external hr team', 'recurring support', 'extra pair of hands', 'outsourced hr department'],
        say: 'Manage is for businesses that need an extra pair of hands. We take on the functions you choose, such as payroll coordination, administration, recruitment and documentation, on an agreed recurring basis.', next: ['payroll', 'price', 'contact'] },
    { id: 'advise', name: 'Advise', at: '#how-we-work', mark: '.model:nth-child(3)', ask: ['consulting advice', 'second opinion', 'hr consultant', 'hr audit', 'specialist guidance', 'only need advice', 'assessment of our hr', 'review our hr'],
        say: 'Advise is for businesses that need specialist expertise: targeted consulting, assessments, recommendations and implementation guidance for a specific HR or organisational challenge.', next: ['hris', 'price', 'contact'] },
    { id: 'price', when: /\b(how much|prices?|pricing|costs?|discounts?|charges?|fees?|ballpark|quotation|budget|expensive|affordable)\b/, name: 'Fees', at: '#how-we-work', ask: ['how much does it cost', 'price', 'pricing', 'your fees', 'what do you charge', 'rates', 'quote', 'is it expensive', 'cheap', 'hourly rate', 'monthly cost', 'budget', 'can I afford it', 'free consultation', 'discount'],
        say: 'The site doesn’t list figures, because each engagement is scoped to the business. How it’s charged: projects have one-time fees, ongoing support is a monthly retainer or hourly, and advice is hourly, daily or per project. Tell us what you need and we can talk through a real number.', next: ['contact', 'build', 'manage', 'advise'] },
    { id: 'process', name: 'What happens first', at: '#process', ask: ['what is your process', 'what happens after I contact you', 'how do we get started', 'next steps', 'where do we begin', 'how does an engagement start', 'what happens on the call', 'how do I start', 'step by step'],
        say: 'Four steps. We understand your business, assess gaps and priorities, recommend the modules and scope that fit, then implement and support. It begins with an email and a short introductory call.', next: ['contact', 'price', 'models'] },
    { id: 'duration', name: 'How long it takes', at: '#process', ask: ['how long does it take', 'timeline', 'how fast', 'when can you start', 'turnaround time', 'duration of a project', 'how quickly', 'deadline', 'urgent'],
        say: 'It depends on the scope, so the site doesn’t promise a timeline. We agree it once we’ve understood your business and recommended a scope of work. If something is urgent, say so when you write.', next: ['book', 'process'] },
    { id: 'approach', when: /\bwhy (should|would) (we|i|anyone) (pick|choose|hire|trust|use) you\b|\bwhy you\b/, name: 'Your approach', at: '#approach', ask: ['what makes you different', 'why choose you', 'your approach', 'your values', 'why should I trust you', 'generic templates', 'tailored', 'how are you better than other agencies', 'principles', 'custom made'],
        say: 'Four things guide the work: people first, always tailored, experience that counts and clarity that lasts. No generic advice; everything is built around your business and your team.', next: ['founder', 'process', 'contact'] },

    { id: 'clients', name: 'Who you help', at: '#who-we-help', ask: ['who do you work with', 'what kind of clients', 'is this for me', 'what size of company', 'which industries', 'do you work with my industry', 'are we too small', 'are we too big', 'ideal client', 'what type of business', 'restaurant', 'clinic', 'shop', 'agency', 'factory', 'school'],
        say: 'Businesses at four stages: startups, small businesses, growing SMEs and established organisations. The site doesn’t limit it to certain industries, so tell us about yours.', next: ['who-startups', 'who-growing', 'contact'] },
    { id: 'who-startups', name: 'Startups', at: '#who-we-help', mark: '.grow-item:nth-child(1)', ask: ['startup', 'new business', 'we just started', 'hiring my first employee', 'early stage company', 'founder of a new company'],
        say: 'Yes, startups and new ventures are who we help first: setting up your first HR processes, employment documentation and organisational structure. HR foundations is usually the place to look.', next: ['hr-foundations', 'build', 'contact'] },
    { id: 'who-small', name: 'Small businesses', at: '#who-we-help', mark: '.grow-item:nth-child(2)', ask: ['small business', 'family business', 'small team', 'cannot afford full time hr', 'no hr person'],
        say: 'Yes. Many small businesses need professional HR support without a full-time HR employee, and that’s exactly the gap we fill.', next: ['manage', 'services', 'contact'] },
    { id: 'who-growing', name: 'Growing SMEs', at: '#who-we-help', mark: '.grow-item:nth-child(3)', ask: ['growing company', 'sme', 'scaling up fast', 'headcount doubling', 'growing quickly', 'mid size company', 'expanding team'],
        say: 'Yes. Growing SMEs come to us when headcount rises, people operations get complex and formal HR systems become necessary.', next: ['hr-systems', 'organisational-design', 'contact'] },
    { id: 'who-established', name: 'Established organisations', at: '#who-we-help', mark: '.grow-item:nth-child(4)', ask: ['large company', 'established organisation', 'enterprise', 'we already have an hr team', 'we already have hr people', 'support our hr department', 'hr transformation', 'corporate', 'big corporations'],
        say: 'Yes. Established organisations bring us in for additional HR projects, recruitment assistance, process improvement or HR transformation, alongside the team they already have.', next: ['advise', 'organisational-design', 'contact'] },

    { id: 'story', name: 'Your story', at: '#our-story', ask: ['your story', 'why did you start', 'what is the story behind the company', 'history of the company', 'why the organised chaos co', 'background of the company', 'mission'],
        say: 'Growth is rarely organised. As a business grows, what once felt manageable gets complicated. A little chaos is inevitable; being overwhelmed by it doesn’t have to be.', next: ['name', 'founder', 'services'] },
    { id: 'name', when: /\bwhy\b.*\b(called|named|name)\b/, name: 'The name', at: '#the-name', ask: ['why the name', 'what does organised chaos mean', 'meaning of the name', 'funny name', 'why chaos', 'who came up with the name'],
        say: '“Organised” is the systems and clarity a business needs to run. “Chaos” is the movement, ambition and people that come with growing one. We bring structure without taking away the energy.', next: ['founder', 'services'] },
    { id: 'founder', when: /\bwho (started|founded|runs|owns|is behind|made|built)\b/, name: 'The founder', at: '#founder', ask: ['who is the founder', 'who runs this', 'who is behind this', 'owner', 'experience of the founder', 'qualifications', 'your background', 'who will I work with', 'ceo', 'team members', 'who is nishi', 'are you qualified', 'credentials'],
        say: 'The founder studied Human Resource Management and Organisation in an international environment, and has worked across recruitment, HR operations, organisational structuring and people management. The focus is on making HR work in the real world.', next: ['approach', 'story', 'contact'] },

    { id: 'where', name: 'Where you work', at: '.contact-note', ask: ['where are you based', 'location', 'office address', 'do you work remotely', 'which city', 'do you work outside india', 'international clients', 'online consultancy', 'which countries', 'visit your office', 'mumbai', 'delhi', 'bangalore', 'pune', 'dubai', 'uk'],
        say: 'We’re based in India. We serve clients across the country, with online consultancy worldwide.', next: ['contact'] },
    { id: 'contact', name: 'Let’s talk', at: '#lets-talk', ask: ['contact details', 'email address', 'phone number', 'how do I reach you', 'whatsapp', 'talk to a human', 'speak to a person', 'real person', 'call you', 'get in touch', 'linkedin', 'instagram', 'send you a message'],
        say: 'The simplest way is email: write to controlroom@theorganisedchaosco.com and a person will read it. You can also answer a short questionnaire, or pick a time for a call. There’s no phone number on the site.', next: ['write', 'enquiry', 'book'] },
    { id: 'enquiry', name: 'The questionnaire', at: '#enquiry', ask: ['enquiry form', 'send an enquiry', 'fill in a form', 'send details', 'request a proposal', 'questionnaire', 'detailed enquiry'],
        say: 'Here’s the questionnaire. Answer what you can and leave the rest. It turns into an email, ready for you to read over and send.', next: ['book'] },

    // Things people ask that the site does not cover, or that the guide should not answer.
    { id: 'jobs', when: /\bare you (guys )?(currently )?(hiring|recruiting)\b|\b(looking for|need|want|get|find me) a job\b|\bjob for me\b|\bmy (cv|resume)\b|\bapply\b|\bwork (for|at) (you|your company)\b/, name: 'Working here', at: '#lets-talk', ask: ['are you hiring', 'i need a job', 'job vacancy', 'apply for a job', 'send my cv', 'resume', 'internship', 'careers', 'work for you', 'i am looking for work', 'fresher jobs'],
        say: 'The site doesn’t list any vacancies. You’re welcome to write and introduce yourself.', next: ['write'] },
    { id: 'results', name: 'Clients and results', at: '#approach', ask: ['testimonials', 'reviews', 'case studies', 'references', 'past clients', 'who have you worked with before', 'success stories', 'portfolio', 'proof of results', 'do you guarantee results'],
        say: 'The site doesn’t show client stories yet, and I won’t invent any. It’s a fair thing to ask us directly.', next: ['founder', 'contact'] },
    { id: 'legal', when: /\b(is it|it is|is this) (il)?legal\b|\b(labou?r|employment) laws?\b|\blegal advice\b/, name: 'Legal questions', at: '#lets-talk', ask: ['is it legal', 'labour law', 'legal advice', 'can I fire someone', 'terminate an employee', 'notice period law', 'gratuity calculation', 'minimum wage', 'provident fund rules', 'pf esi', 'tax advice', 'employment tribunal', 'sue', 'lawsuit', 'maternity leave law', 'dismissal'],
        say: 'I can’t give legal or tax advice, and a wrong answer there could cost you. For a real situation, speak to a qualified adviser. If it’s about setting up the right policies and paperwork, we can talk it through.', next: ['hr-foundations', 'contact'] },
    { id: 'personal', when: /\b(harass\w*|bully\w*|assault\w*|discriminat\w*)\b.*\b(me|my|i)\b|\b(me|my|i)\b.*\b(harass\w*|bully\w*|assault\w*|discriminat\w*)\b/, name: 'A problem at work', at: '', ask: ['i am being harassed at work', 'my boss is bullying me', 'harassment', 'discrimination at my job', 'i was fired unfairly', 'my employer has not paid me', 'abuse at work', 'posh complaint'],
        say: 'I’m sorry you’re dealing with that. This site helps businesses set up their HR, so I’m not the right place for a personal case. Please speak to someone you trust and a qualified adviser where you live. If you’re in danger, call your local emergency number.', next: [] },
    { id: 'privacy', name: 'What happens to your messages', at: '', ask: ['privacy', 'is my data safe', 'do you store my messages', 'confidential', 'gdpr', 'who can read this chat', 'is this conversation recorded', 'nda'],
        say: 'This chat isn’t saved by the site, and it’s gone when you close the page. If I can’t answer something myself, your question goes to a small AI model on Cloudflare that helps me find the answer. Please leave out anything personal about your employees. Details you give for a call go to Cal.com, our booking page, only to arrange it.', next: ['write', 'contact'] },
    { id: 'bot', when: /\b(talking|speaking|chatting) (to|with) a (human|person|bot|robot|machine)\b|\bare you (a |an )?(real|human|person|bot|robot|ai|machine|chatgpt|automated)\b/, name: 'Who you’re talking to', at: '', ask: ['are you a bot', 'are you human', 'are you real', 'is this ai', 'chatgpt', 'am i talking to a person', 'who am i talking to', 'what are you', 'what can you do'],
        say: 'I’m an automated guide to this site, not a person. I can answer from what’s written here, walk you through the page and help you get in touch.', next: ['tour', 'services', 'contact'] },
];

// The walk through the page, top to bottom.
export const TOUR = [
    ['#problem', 'This is where most growing businesses begin. Paperwork, payroll, roles and hiring all pile up at once.'],
    ['#services', 'Six services cover it. You can take one, or put several together.'],
    ['#the-name', 'This is the idea behind the name: keep the energy, add the structure.'],
    ['#founder', 'The person behind it, and what they bring to the work.'],
    ['#how-we-work', 'Three ways to work together: a one-off project, ongoing support, or advice when you need it.'],
    ['#process', 'Every engagement takes the same four steps, starting with understanding your business.'],
    ['#who-we-help', 'From a first hire to a large team. Find the stage that sounds like you.'],
    ['#lets-talk', 'And this is where we start talking. Write to us, answer a few questions or book a call. That’s the whole page.'],
];

// Small talk, and the things that are not questions about the business.
export const TALK = {
    hello: 'Hello. Ask me anything about the business, or tell me what’s going on in yours.',
    thanks: 'You’re welcome. Anything else you’d like to know?',
    bye: 'Goodbye, and good luck with the chaos.',
    good: 'Good. What would you like to look at next?',
    rude: 'I’ll stick to being useful. Is there something about HR or your business I can help with?',
    tricks: 'I only answer from what’s on this site, so that won’t get far with me. Ask me about the services, fees or how we work.',
    english: 'I can only follow English for now. You can still write to us by email.',
    lost: 'I don’t have an answer to that on this site, and I’d rather say so than guess. You can ask us directly, or try one of these.',
    unsure: 'I’m not certain I followed. Did you mean one of these?',
    long: 'That’s a lot to take in at once. Could you put it in a sentence or two?',
};
