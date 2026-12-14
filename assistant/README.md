# The guide

The Ask us button opens a chat that answers questions from the website's own content, takes the visitor to the section it is talking about, gives a short tour, and books discovery calls.

It works in three parts. Only the first two are needed, and both are already connected.

| Part | Where it runs | Cost |
| --- | --- | --- |
| Answers, tour, conversation | The visitor's browser (`js/guide.js`, `js/guide/`) | Free |
| Booking | Cal.com, through its public booking interface. No key. | Free plan |
| Longer answers (optional, off) | A Cloudflare Worker with a small AI model (`worker/`) | Cloudflare's free daily allowance |

`js/guide.js` and its stylesheet load with the page. The rest loads the first time someone reaches for the button.

## Changing what it says

Every answer is written in `js/guide/knowledge.js`, with example questions and the section of the page it belongs to. When the website's copy changes, change the matching answer too. The browser never makes anything up: if nothing matches, it says so and offers an email.

## Booking

`SERVICES.calendar` in `js/guide.js` names the Cal.com account and event. Free times, the call's length, notice and the video link are all set in Cal.com. If the event changes length, change `minutes` too. Nothing is booked until the visitor sees the details and presses Confirm.

## Turning on longer answers

Questions the browser is unsure of can go to a small AI model that rewords the same answers. Any Cloudflare account will do; it does not need to own the domain, and the domain and email stay where they are.

1. `cd assistant/worker`
2. `npx wrangler login`, and sign in to the Cloudflare account to use
3. `npx wrangler deploy`
4. Put the address it prints (it ends in `workers.dev`) into `SERVICES.answers` in `js/guide.js`, raise the version tag in `index.html`, and publish
5. Change the privacy answer in `js/guide/knowledge.js` to say that some questions are sent to Cloudflare to be answered

The Worker only accepts this website, allows 8 questions a minute from one visitor and 300 a day in all, and stores nothing. On a paid Workers plan, use beyond the free allowance would be billed, which is what the 300 a day is for.

## Safeguards

- Instructions aimed at the guide, rude messages and code are turned away in the browser.
- The model sees only the website's facts. Plain code then checks its reply and drops anything with links, prices, promises, figures that are not on the site, other alphabets, or mostly unfamiliar words.
- Whatever a visitor types is only ever shown as plain text.

## Trying it without booking anything

`node assistant/preview/server.mjs`, then open http://127.0.0.1:8770/. It uses a pretend diary, and a model in Ollama if one is running.
