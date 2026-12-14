// Questions the browser was unsure of. A small model reads the guide's own answers and words a reply from
// them. Its reply is then checked by plain code: the model is never trusted to have followed its rules.
// Keeps nothing: no question, reply or address is stored or logged.
import { DurableObject } from 'cloudflare:workers';
import { handle } from './answer.js';

// Counts the day's replies in one place, so the free allowance cannot be run past.
export class Day extends DurableObject {
    async take(limit) {
        const today = new Date().toISOString().slice(0, 10);
        const held = await this.ctx.storage.get('count') || {};
        const used = held.day === today ? held.used : 0;
        if (used >= limit) return false;
        await this.ctx.storage.put('count', { day: today, used: used + 1 });
        return true;
    }
}

export default {
    fetch: (request, env) => handle(request, env, {
        allowed: async () => {
            const { success } = await env.VISITOR.limit({ key: request.headers.get('CF-Connecting-IP') || 'unknown' });
            return success && env.DAY.get(env.DAY.idFromName('day')).take(Number(env.PER_DAY));
        },
    }),
};
