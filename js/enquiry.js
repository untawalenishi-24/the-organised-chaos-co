(() => {
    'use strict';
    // The enquiry form has no server behind it: the answers are laid out as an
    // email to us, which opens in the visitor's own mail app (or in Gmail) for
    // them to read over and send. Nothing leaves the page before that.
    const form = document.querySelector('.enquiry-form');
    if (!form) return;
    const gmail = form.querySelector('.enquiry-gmail');
    const status = form.querySelector('.enquiry-status');
    const to = form.dataset.to;

    function letter() {
        const answers = new FormData(form);
        const value = name => answers.getAll(name).map(text => String(text).trim()).filter(Boolean).join(', ');
        const rows = [
            ['Company', value('Company')],
            ['Industry', value('Industry')],
            ['Employee headcount, roughly', value('Employees')],
            ['Support needed', value('Support')],
            ['One-time or ongoing', value('Engagement')],
        ].filter(([, text]) => text);
        const lines = rows.map(([name, text]) => `${name}: ${text}`);
        const details = value('Details');
        if (details) lines.push('', details);
        const empty = !lines.length;
        // Chaos Bot asks for a name to sign with; the form itself leaves that to the visitor's own email.
        const name = value('Name');
        if (name) lines.push('', 'Kind regards,', name);
        const company = value('Company');
        return { empty, rows: [...rows, ...(details ? [['Details', details]] : []), ...(name ? [['From', name]] : [])], subject: company ? `Enquiry from ${company}` : 'Enquiry from the website', body: `Hello,\n\n${lines.join('\n')}\n` };
    }
    const query = parts => Object.entries(parts).map(([key, text]) => `${key}=${encodeURIComponent(text.replace(/\n/g, '\r\n'))}`).join('&');

    function update() {
        const { subject, body } = letter();
        gmail.href = `https://mail.google.com/mail/?view=cm&fs=1&to=${to}&${query({ su: subject, body })}`;
        status.textContent = '';
        write();
    }
    // The same answers, written on a sheet that rises from its envelope as it fills.
    const letterbox = document.querySelector('.letter');
    const list = letterbox?.querySelector('ul');
    function write() {
        if (!list) return;
        const answers = new FormData(form);
        const value = name => answers.getAll(name).map(text => String(text).trim()).filter(Boolean).join(', ');
        const people = value('Employees');
        const rows = [value('Company'), value('Industry'), people && (/^\d+$/.test(people) ? `${people} ${people === '1' ? 'person' : 'people'}` : people), value('Support'), value('Engagement'), value('Details'), value('Name') && `From ${value('Name')}`];
        rows.forEach((text, index) => {
            const row = list.children[index] || list.appendChild(document.createElement('li'));
            row.textContent = text || '';
            row.classList.toggle('is-written', Boolean(text));
        });
        letterbox.style.setProperty('--written', rows.filter(Boolean).length);
        letterbox.classList.remove('is-sealed');
    }
    const seal = () => letterbox?.classList.add('is-sealed');
    // For Chaos Bot, which fills in this same form from the chat and opens the same email.
    window.enquiry = {
        draft() {
            const { empty, rows, subject, body } = letter();
            return { empty, rows, mailto: `mailto:${to}?${query({ subject, body })}`, gmail: `https://mail.google.com/mail/?view=cm&fs=1&to=${to}&${query({ su: subject, body })}` };
        },
        seal,
    };
    gmail.hidden = false;
    form.addEventListener('input', update);
    form.addEventListener('submit', event => {
        event.preventDefault();
        const { empty, subject, body } = letter();
        if (empty) {
            status.textContent = 'Answer at least one question first, so we know where to begin.';
            form.querySelector('input').focus({ preventScroll: true });
            return;
        }
        location.href = `mailto:${to}?${query({ subject, body })}`;
        seal();
        status.textContent = 'Your email is ready in your mail app. If nothing opened, use Gmail instead.';
    });
    update();
})();
