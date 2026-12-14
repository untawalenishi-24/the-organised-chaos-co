// The whole site with both services standing in, for trying the guide before any account is connected:
//   node assistant/preview/server.mjs        then open http://127.0.0.1:8770/
// The calendar is the real script in ../calendar on a made-up calendar: nothing is booked and no email is
// sent. Harder questions go to a model in Ollama on this computer, if there is one (MODEL, default qwen2.5:14b).
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { extname, join, normalize } from 'node:path';
import vm from 'node:vm';
import { handle } from '../worker/answer.js';

const root = new URL('../../', import.meta.url).pathname;
const port = Number(process.env.PORT) || 8770;
const site = `http://127.0.0.1:${port}`;

// ---- A calendar that only exists here ----
export async function fakeCalendar() {
    const events = [], mail = [], store = new Map();
    const at = (days, hour) => { const date = new Date(Date.now() + days * 864e5 + 330 * 6e4).toISOString().slice(0, 10); return new Date(`${date}T${hour}:00+05:30`); };
    const busy = [[2, '11:00', '12:30'], [3, '10:00', '18:00'], [4, '15:00', '16:00']].map(([day, from, to]) => ({ start: at(day, from), end: at(day, to) }));
    const context = vm.createContext({
        console, Date, JSON,
        Calendar: {
            Freebusy: { query: () => ({ calendars: { primary: { busy: [...busy, ...events.map(item => ({ start: item.start.dateTime, end: item.end.dateTime }))] } } }) },
            Events: { list: (_, query) => ({ items: events.filter(item => `guide=${item.extendedProperties.private.guide}` === query.privateExtendedProperty) }), insert: event => { events.push(event); return { htmlLink: '' }; } },
        },
        PropertiesService: { getScriptProperties: () => ({ getProperty: key => store.get(key) ?? null, setProperty: (key, value) => store.set(key, value), deleteProperty: key => store.delete(key), getProperties: () => Object.fromEntries(store) }) },
        LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
        MailApp: { sendEmail: message => mail.push(message) },
        Session: { getEffectiveUser: () => ({ getEmail: () => 'owner@example.com' }) },
        Utilities: { getUuid: randomUUID, formatDate: (date, _, pattern) => { const local = new Date(date.getTime() + 330 * 6e4).toISOString(); return pattern === 'yyyy-MM-dd' ? local.slice(0, 10) : local.slice(0, 16); } },
        ContentService: { MimeType: { JSON: 'json' }, createTextOutput: text => ({ text, setMimeType() { return this; } }) },
    });
    vm.runInContext(await readFile(join(root, 'assistant/calendar/Code.gs'), 'utf8'), context);
    return { context, events, mail, get: () => context.doGet().text, post: contents => context.doPost({ postData: { contents } }).text };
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
    const calendar = await fakeCalendar();
    createServer(async (request, response) => {
        const path = new URL(request.url, site).pathname;
        const body = await new Promise(done => { let text = ''; request.on('data', part => { text += part; }).on('end', () => done(text)); });
        if (path === '/calendar') { response.setHeader('Content-Type', 'application/json'); response.end(request.method === 'POST' ? calendar.post(body) : calendar.get()); return; }
        if (path === '/answers') {
            const result = await handle(new Request(site + path, { method: request.method, headers: { Origin: request.headers.origin || site, 'Content-Type': 'application/json' }, ...(body ? { body } : {}) }), { ...localModel, ORIGINS: site }, { allowed: async () => true });
            response.writeHead(result.status, Object.fromEntries(result.headers)).end(await result.text());
            return;
        }
        try {
            const file = join(root, normalize(decodeURIComponent(path === '/' ? '/index.html' : path)));
            if (!file.startsWith(root)) throw new Error('outside');
            let data = await readFile(file);
            if (file.endsWith('.html')) data = String(data).replace('<head>', '<head><script>window.guideServices={calendar:"/calendar",answers:"/answers"}</script>');
            response.setHeader('Content-Type', TYPES[extname(file)] || 'application/octet-stream');
            response.setHeader('Cache-Control', 'no-store');
            response.end(data);
        } catch { response.writeHead(404).end(); }
    }).listen(port, '127.0.0.1', () => console.log(site));
}
