# Chaos Bot, the guide

The Chaos Bot button opens a chat that answers questions from the website's own content, takes the visitor to the section it is talking about, gives a short tour, writes the visitor's enquiry with them, and books introductory calls.

It works in three parts, all connected. If the third is unreachable or over its daily limit, the first two carry on without it.

| Part | Where it runs | Cost |
| --- | --- | --- |
| Answers, tour, conversation | The visitor's browser (`js/guide.js`, `js/guide/`) | Free |
| Booking | Cal.com, through its public booking interface. No key. | Free plan |
| Looser questions | A Cloudflare Worker with a small AI model (`worker/`) | Cloudflare's free daily allowance |

`js/guide.js` and its stylesheet load with the page. The rest loads the first time someone reaches for the button.

## Changing what it says

Every answer is written in `js/guide/knowledge.js`, with example questions and the section of the page it belongs to. When the website's copy changes, change the matching answer too. The browser never makes anything up: if nothing matches, it says so and offers an email.

## Writing to us

`js/guide/letter.js` asks the questionnaire's questions one at a time in the chat and fills in the real form on the page as the answers come, so the envelope beside it fills too. It offers the questionnaire's own choices as buttons, ticks what the visitor already mentioned, and asks for a name to sign with. At the end the finished email opens in the visitor's own mail app or Gmail, and they press send: the site sends nothing itself. To let it send directly, a sending service would have to be added to the Worker.

## Booking

`SERVICES.calendar` in `js/guide.js` names the Cal.com account and event. Free times, the call's length, notice and the video link are all set in Cal.com. If the event changes length, change `minutes` too. Nothing is booked until the visitor sees the details and presses Confirm.

## Looser questions

Questions the browser is unsure of go to a small AI model that rewords the same answers. It runs as the Worker `site-guide` on Aditya's Cloudflare account. The domain and email have nothing to do with it.

- After changing `js/guide/knowledge.js`, or anything in `assistant/worker`, put it up again: `cd assistant/worker && npx wrangler deploy`
- To turn it off, empty `SERVICES.answers` in `js/guide.js` and take the Cloudflare sentence out of the privacy answer in `js/guide/knowledge.js`
- To move it to another account, `npx wrangler login` there, deploy, and put the new address into `SERVICES.answers`

The Worker only accepts this website, allows 8 questions a minute from one visitor and 300 a day in all, and stores nothing. On a paid Workers plan, use beyond the free allowance would be billed, which is what the 300 a day is for.

## Safeguards

- Instructions aimed at the guide, rude messages and code are turned away in the browser.
- The model sees only the website's facts. Plain code then checks its reply and drops anything with links, prices, promises, figures that are not on the site, other alphabets, or mostly unfamiliar words.
- Whatever a visitor types is only ever shown as plain text.

## Trying it without booking anything

`node assistant/preview/server.mjs`, then open http://127.0.0.1:8770/. It uses a pretend diary, and a model in Ollama if one is running. With `ANSWERS=https://…workers.dev/` in front, the real Worker answers instead.
