// The whole site with both services standing in, for trying the guide before any account is connected:
//   node assistant/preview/server.mjs        then open http://127.0.0.1:8770/
// The calendar answers the way Cal.com does, from a made-up diary: nothing is booked and no email is sent. Harder questions go to a model in Ollama on this computer, if there is one (MODEL, default qwen2.5:14b).
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { handle } from '../worker/answer.js';

const root = new URL('../../', import.meta.url).pathname;
const port = Number(process.env.PORT) || 8770;
const site = `http://127.0.0.1:${port}`;

// ---- A diary that only exists here, answering in Cal.com's shape ----
export function fakeCalendar() {
    const taken = new Set(), bookings = [];
    const times = () => {
        const data = {};
        for (let ahead = 1; ahead <= 14; ahead++) {
            const date = new Date(Date.now() + ahead * 864e5 + 330 * 6e4).toISOString().slice(0, 10);
            if ([0, 6].includes(new Date(date).getUTCDay())) continue;
            const open = Array.from({ length: 12 }, (_, k) => `${date}T${String(9 + (k >> 1)).padStart(2, '0')}:${k % 2 ? '30' : '00'}:00.000+05:30`).filter(time => !taken.has(Date.parse(time)));
            if (open.length) data[date] = open.map(start => ({ start }));
        }
        return data;
    };
    const refuse = message => [400, { status: 'error', error: { code: 'BadRequestException', message } }];
    return { bookings, taken, slots: () => [200, { status: 'success', data: times() }], book(text) {
        const ask = JSON.parse(text), at = Date.parse(ask.start);
        if (!ask.attendee?.name || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(ask.attendee.email)) return refuse('attendee must have a name and an email');
        if (!Object.values(times()).flat().some(slot => Date.parse(slot.start) === at)) return refuse('User either already has booking at this time or is not available');
        taken.add(at); bookings.push(ask);
        return [201, { status: 'success', data: { status: 'accepted', uid: 'preview', start: ask.start } }];
    } };
}

// ---- A model on this computer, in the shape the Worker expects ----
export const localModel = {
    MODEL: process.env.MODEL || 'qwen2.5:14b',
    AI: { run: async (model, { messages, temperature, max_tokens }) => {
        const response = await fetch('http://127.0.0.1:11434/api/chat', { method: 'POST', body: JSON.stringify({ model, messages, stream: false, options: { temperature, num_predict: max_tokens, num_ctx: 8192 } }) });
        if (!response.ok) throw new Error('no model');
        return { response: (await response.json()).message.content };
    } },
};

const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2', '.webp': 'image/webp' };
if (process.argv[1] === new URL(import.meta.url).pathname) {
    const calendar = fakeCalendar();
    createServer(async (request, response) => {
        const path = new URL(request.url, site).pathname;
        const body = await new Promise(done => { let text = ''; request.on('data', part => { text += part; }).on('end', () => done(text)); });
        if (path.startsWith('/cal/')) { const [status, data] = request.method === 'POST' ? calendar.book(body) : calendar.slots(); response.writeHead(status, { 'Content-Type': 'application/json' }).end(JSON.stringify(data)); return; }
        // With ANSWERS set to the Worker's address, the real Worker answers, as it would on the website.
        if (path === '/answers' && process.env.ANSWERS) {
            const result = await fetch(process.env.ANSWERS, { method: 'POST', headers: { Origin: 'https://theorganisedchaosco.com', 'Content-Type': 'application/json' }, body });
            response.writeHead(result.status, { 'Content-Type': 'application/json' }).end(await result.text());
            return;
        }
        if (path === '/answers') {
            const result = await handle(new Request(site + path, { method: request.method, headers: { Origin: request.headers.origin || site, 'Content-Type': 'application/json' }, ...(body ? { body } : {}) }), { ...localModel, ORIGINS: site }, { allowed: async () => true });
            response.writeHead(result.status, Object.fromEntries(result.headers)).end(await result.text());
            return;
        }
        try {
            const file = join(root, normalize(decodeURIComponent(path === '/' ? '/index.html' : path)));
            if (!file.startsWith(root)) throw new Error('outside');
            let data = await readFile(file);
            if (file.endsWith('.html')) data = String(data).replace('<head>', '<head><script>window.guideServices={calendar:{api:"/cal",username:"preview",event:"30min",minutes:30},answers:"/answers"}</script>');
            response.setHeader('Content-Type', TYPES[extname(file)] || 'application/octet-stream');
            response.setHeader('Cache-Control', 'no-store');
            response.end(data);
        } catch { response.writeHead(404).end(); }
    }).listen(port, '127.0.0.1', () => console.log(site));
}
