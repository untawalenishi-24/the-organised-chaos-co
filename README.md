# The Organised Chaos Co.

A responsive, static website for HR, recruitment and business operations.

## Development

From this checkout, start a local server:

```sh
python3 -m http.server 8000 --bind 0.0.0.0
```

No package installation, build, API keys or backend are required. All images and fonts are served locally.

## Pages

| File | Page |
| --- | --- |
| `index.html` | Home |
| `our-story.html` | Our story |
| `what-we-do.html` | What we do |
| `how-we-work.html` | How we work |
| `who-we-help.html` | Who we help |
| `lets-talk.html` | Let's talk |

Every page is plain HTML and carries its own copy of the header and footer, so a change to either has to be made in all six files. The current page is marked in the header with `aria-current="page"`. Every CSS and JavaScript link ends in `?v=<date>-<n>`; change it in all six files whenever a stylesheet or script changes.

`js/pager.js` moves each page one screen at a time. A section marked `data-stop` is a stop, and taller sections get more than one. A light touch moves one stop, a strong swipe or a wheel that keeps turning travels several, and a finger always goes on in the direction it was heading. The last section shares its screen with the footer when both fit. The six services on What we do are one stop: `js/stage.js` builds the row that picks between them. `css/pages.css` holds the styles for the page sections, and the rest of `css/` covers the header, the drawings and the process map. Each service drawing is its own file in `js/`.

The small drawings on the cards are plain SVG in the pages, each drawn in its finished state. `js/scenes.js` sets them back to their first state before they are seen and lets them go when they are; `css/scenes.css` does the moving. The larger scenes have their own scripts: `js/crew.js` and `js/who.js` (a business growing on Who we help) and `js/drift.js` (loose pieces filing into rows on Our story). They only run while they are on screen.

Reduced motion turns the stepping and the animation off. Without JavaScript the pages read as ordinary documents.

## Contact

The enquiry form on `lets-talk.html` does not send anything itself. `js/enquiry.js` turns the answers into an email, which the visitor reads over and sends from their own mail app or Gmail.

Email links open a composer addressed to `untawale.nishi@gmail.com` (temporary, until the domain mailbox is ready); the contact card also offers an Open in Gmail link and a Copy address button for visitors without a mail app. The Book a discovery call buttons lead to the enquiry form, because `https://cal.com/theorganisedchaosco` does not exist yet. Once that page is set up, point them there.

## Hosting and domain

GoDaddy manages the domain registration and DNS. The repository's `CNAME` declares `theorganisedchaosco.com`, which is consistent with a GitHub Pages custom domain.

To confirm the deployment, inspect this repository's **Settings → Pages** for the publishing source, custom domain and HTTPS status, and GoDaddy's DNS records for the destination of the root domain and `www`. Domain registration and website hosting are separate services.

If GitHub Pages is the configured host, these files can be published directly from the configured branch/root; no application server or build step is necessary. Confirm the publishing source in the original repository, `untawalenishi-24/the-organised-chaos-co`, before deploying changes from a fork.

## Visual assets and fonts

The hero and story photographs are original images generated for this site. The cover logo and header wordmark are transparent PNGs cut from the original logo. Typography uses two self-hosted variable WOFF2 families, upright only: Cormorant Garamond for headings and Inter for text, on one four-step size scale (display, title, subtitle, lead) defined as CSS variables. No italics are used anywhere.

Font sources: [Cormorant Garamond](https://github.com/google/fonts/tree/main/ofl/cormorantgaramond) and [Inter](https://github.com/google/fonts/tree/main/ofl/inter). Their SIL Open Font License notices are included in `fonts/`.
