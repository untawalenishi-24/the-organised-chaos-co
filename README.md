# The Organised Chaos Co.

A responsive, static website for an organisational design and performance consultancy: making organisations make sense.

## Development

From this checkout, start a local server:

```sh
python3 -m http.server 8000 --bind 0.0.0.0
```

No package installation, build, API keys or backend are required. All images and fonts are served locally.

## The page

The whole site is one page, `index.html`, read from top to bottom. Nothing on it has to be clicked open. Home opens with the short version (the problems it solves and the three disciplines: Organisational Architecture, Performance Architecture and Organisational Infrastructure) and the parts below give each in full.

| Part | Address |
| --- | --- |
| Home | `#home` |
| Our story | `#our-story` |
| What we do | `#what-we-do` |
| Our approach | `#how-we-work` |
| Who we work with | `#who-we-help` |
| Let's talk | `#lets-talk` |

The header lists the parts, travels to them, and lights the one on screen (`js/site.js`). `our-story.html`, `what-we-do.html`, `how-we-work.html`, `who-we-help.html` and `lets-talk.html` hold no content: the site had six pages for a short while, and these send their old addresses to the matching part. The cover logo's line under the name is real text (`.cover-tagline`), not part of `images/logo-cover.svg`, so it can be changed in `index.html`. Every file the page loads is asked for under an address that changes when the file does (`css/pages.css?v=<hash>`), so a browser that saved an older copy can never show it beside newer files. `tools/stamp.mjs` writes these versions, and `.githooks/pre-commit` runs it before every commit; turn the hook on once per checkout with `git config core.hooksPath .githooks`. Never edit a `?v=` by hand.

The page scrolls the ordinary way: the browser moves it and nothing holds it or pulls it back. `js/pager.js` only knows where each screen of the page is. A section marked `data-stop` is a screen; a section taller than the window uses the `data-stop` parts inside it. Links and the menu travel to these, drawings wait until the page has slowed down before they start, and a wheel or trackpad that stops within a tenth of a screen of the next one is eased onto it, always onwards. `css/pages.css` holds the styles for most sections, and the rest of `css/` covers the header, the drawings and the process map.

Each of the three discipline drawings is its own file in `js/` (`chart.js`, `route.js`, `belt.js`); `js/stage.js` plays each one's short story when it comes on screen. The small drawings on the cards are plain SVG in the page, each drawn in its finished state. `js/scenes.js` sets them back to their first state before they are seen and lets them go when they are; `css/scenes.css` does the moving. The six steps of Our approach are a process map (`js/process.js`). The larger scenes have their own scripts: `js/crew.js` and `js/who.js` (a business growing, in Who we help) and `js/drift.js` (loose pieces filing into rows, in Our story). They only run while they are on screen.

Reduced motion turns the animation off. Without JavaScript the page reads as an ordinary document.

## Contact

Every main button says Let's talk and goes to one place, the Let's talk section, where there are three ways to begin: email (first), the questionnaire (`#enquiry`), or a time on the calendar at `https://cal.com/nishi-untawale-yuy2ib/30min`. Call lengths and free times are set in Cal.com.

The questionnaire does not send anything itself. `js/enquiry.js` turns the answers into an email, which the visitor reads over and sends from their own mail app or Gmail. The email card also offers an Open in Gmail link and a Copy address button for visitors without a mail app. `js/contact.js` brings the three cards in.

## Chaos Bot, the guide

The Chaos Bot button opens a chat that answers from the site's own content, shows the matching section and books introductory calls on Cal.com. See [assistant/README.md](assistant/README.md).

## Hosting and domain

GoDaddy manages the domain registration and DNS. The repository's `CNAME` declares `theorganisedchaosco.com`, which is consistent with a GitHub Pages custom domain.

To confirm the deployment, inspect this repository's **Settings → Pages** for the publishing source, custom domain and HTTPS status, and GoDaddy's DNS records for the destination of the root domain and `www`. Domain registration and website hosting are separate services.

If GitHub Pages is the configured host, these files can be published directly from the configured branch/root; no application server or build step is necessary. Confirm the publishing source in the original repository, `untawalenishi-24/the-organised-chaos-co`, before deploying changes from a fork.

## Visual assets and fonts

The hero and story photographs are original images generated for this site. The cover logo and header wordmark are transparent PNGs cut from the original logo. Typography uses two self-hosted variable WOFF2 families, upright only: Cormorant Garamond for headings and Inter for text, on one four-step size scale (display, title, subtitle, lead) defined as CSS variables. No italics are used anywhere.

Font sources: [Cormorant Garamond](https://github.com/google/fonts/tree/main/ofl/cormorantgaramond) and [Inter](https://github.com/google/fonts/tree/main/ofl/inter). Their SIL Open Font License notices are included in `fonts/`.
