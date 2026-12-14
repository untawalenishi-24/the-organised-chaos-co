# The Organised Chaos Co.

A responsive, static website for HR, recruitment and business operations.

## Development

From this checkout, start a local server:

```sh
python3 -m http.server 8000 --bind 0.0.0.0
```

No package installation, build, API keys or backend are required. All images and fonts are served locally.

## The page

The whole site is one page, `index.html`, read from top to bottom. Nothing on it has to be clicked open. Home opens with the short version (the six services, three steps, who we work with) and the parts below give each in full.

| Part | Address |
| --- | --- |
| Home | `#home` |
| Our story | `#our-story` |
| What we do | `#what-we-do` |
| How we work | `#how-we-work` |
| Who we help | `#who-we-help` |
| Let's talk | `#lets-talk` |

The header lists the parts, travels to them, and lights the one on screen (`js/site.js`). `our-story.html`, `what-we-do.html`, `how-we-work.html`, `who-we-help.html` and `lets-talk.html` hold no content: the site had six pages for a short while, and these send their old addresses to the matching part. Every CSS and JavaScript link ends in `?v=<date>-<n>`; change it whenever a stylesheet or script changes.

`js/pager.js` moves the page one screen at a time. A section marked `data-stop` is a stop. A section taller than the screen stops on the `data-stop` parts inside it; parts that fit on one screen together share a stop, and a stop that would show nothing new is left out. A light touch moves one stop, a strong swipe or a wheel that keeps turning travels several, and a finger always goes on in the direction it was heading. The last section shares its screen with the footer when both fit. `css/pages.css` holds the styles for most sections, and the rest of `css/` covers the header, the drawings and the process map.

Each of the six service drawings is its own file in `js/`; `js/stage.js` plays each one's short story when it comes on screen. The small drawings on the cards are plain SVG in the page, each drawn in its finished state. `js/scenes.js` sets them back to their first state before they are seen and lets them go when they are; `css/scenes.css` does the moving. The larger scenes have their own scripts: `js/crew.js` and `js/who.js` (a business growing, in Who we help) and `js/drift.js` (loose pieces filing into rows, in Our story). They only run while they are on screen.

Reduced motion turns the stepping and the animation off. Without JavaScript the page reads as an ordinary document.

## Contact

The enquiry form in Let's talk does not send anything itself. `js/enquiry.js` turns the answers into an email, which the visitor reads over and sends from their own mail app or Gmail.

Email links open a composer addressed to `untawale.nishi@gmail.com` (temporary, until the domain mailbox is ready); the contact card also offers an Open in Gmail link and a Copy address button for visitors without a mail app. The Book a discovery call buttons lead to the enquiry form, because `https://cal.com/theorganisedchaosco` does not exist yet. Once that page is set up, point them there.

## Hosting and domain

GoDaddy manages the domain registration and DNS. The repository's `CNAME` declares `theorganisedchaosco.com`, which is consistent with a GitHub Pages custom domain.

To confirm the deployment, inspect this repository's **Settings → Pages** for the publishing source, custom domain and HTTPS status, and GoDaddy's DNS records for the destination of the root domain and `www`. Domain registration and website hosting are separate services.

If GitHub Pages is the configured host, these files can be published directly from the configured branch/root; no application server or build step is necessary. Confirm the publishing source in the original repository, `untawalenishi-24/the-organised-chaos-co`, before deploying changes from a fork.

## Visual assets and fonts

The hero and story photographs are original images generated for this site. The cover logo and header wordmark are transparent PNGs cut from the original logo. Typography uses two self-hosted variable WOFF2 families, upright only: Cormorant Garamond for headings and Inter for text, on one four-step size scale (display, title, subtitle, lead) defined as CSS variables. No italics are used anywhere.

Font sources: [Cormorant Garamond](https://github.com/google/fonts/tree/main/ofl/cormorantgaramond) and [Inter](https://github.com/google/fonts/tree/main/ofl/inter). Their SIL Open Font License notices are included in `fonts/`.
