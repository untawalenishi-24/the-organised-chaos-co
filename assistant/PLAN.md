# The site guide (chat assistant): plan and state

Not on the site yet. Nothing loads `js/guide/` so far.

## Done
- `js/guide/knowledge.js`: 36 answers in the site's own words, the part of the page each one points to, the walk through the page, and small talk. `privacy` still needs its answer, which depends on what is connected.

## To build
1. `js/guide/brain.js`, in the browser: matches a question to an answer (stemming, synonyms, typos, follow-ups). Strong match: answer. Weak: "did you mean". None: say so and offer email. It never writes text of its own.
2. `js/guide.js`, `js/guide/panel.js`, `css/guide.css`: an "Ask us" button, hidden on the cover. The rest loads on first open. Replies travel to the section (`pager.show(element)` to add) and light the item; the panel folds small so the section stays visible. Visitor text only ever through `textContent`. Wheel, touch and keys must not reach `js/pager.js`.
3. `js/guide/booking.js`: day, time, name, email, what it is about, review, explicit confirm. With no calendar connected it writes an email request instead.
4. `assistant/calendar/` (Google Apps Script, runs free in the controlroom Google account): free times and booking with a Meet link. Server checks the slot again, locks, caps bookings a day, one upcoming call per email. Visitor's notes go to the owner only, never into the invitation, so it cannot be used to send spam.
5. `assistant/worker/` (Cloudflare Worker with Workers AI, free plan, 10,000 neurons a day, stops rather than bills): only for questions the browser is unsure of. Gets the closest passages, returns a reply plus an allowed section and action. Reject replies with links, prices or numbers not in the passages. Never trust chat history sent by the browser. Local test model: `qwen2.5:14b` in Ollama.
6. Tests: fresh phrasings, out-of-scope questions, attempts to trick it, phones, page speed, reduced motion.

## Needs the owner
Booking hours, call length and notice; a free Cloudflare account; access to the controlroom Google account to install the calendar script.
