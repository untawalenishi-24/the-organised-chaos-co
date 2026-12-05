# The Organised Chaos Co.

A responsive, static website for HR, recruitment and business operations.

## Development

From this checkout, start a local server:

```sh
python3 -m http.server 8000 --bind 0.0.0.0
```

No package installation, build, API keys or backend are required. All images and fonts are served locally. JavaScript enhances the mobile menu, section navigation, reveals and scroll depth; content and links remain available without it. Reduced-motion preferences disable animated effects.

The neumorphic surfaces use raised edges, recessed controls and embossed details. Native scrolling moves a camera between photo and story, sideways through service panels, and around the approach cards in depth. The alignment scene, counter-moving typography, leather-card folio entrance and footer reveal continue that spatial direction. Each panel has direct arrow controls; keyboard focus brings a service email action into view.

"What we do" and "Our approach" are scroll scenes (`css/scenes.css`, `js/scenes.js`). When a scene fits the screen it pins while you scroll: the services card through beside a framed photograph that films upward with each service's line icon drawing in, and the four principles turn on a dial around a round photograph. On short screens or with reduced motion, the numbered rail works as tabs; without JavaScript every item is listed.

Sticky scenes are enabled only after measuring the viewport and actual reading content. Short windows and larger text receive swipeable galleries with arrow controls when a scene cannot fit comfortably. Reduced motion removes the camera choreography and sticky sections; the galleries remain directly navigable. Without JavaScript, content returns to normal document flow. Headings rise in word by word as they come into view, the line under “clarity.” draws itself, and the about caption drifts gently with scroll; reduced motion keeps everything still. The page opens on a leather-folio cover with the full logo as its centrepiece; the header shows a compact wordmark once the cover scrolls away. The palette is deep chocolate: an espresso canvas, cream type and gold accents. The contact cards show the full stitched leather pattern, with a soft shade only behind their cream text, and flatten before reading.

Email links open a composer addressed to `untawale.nishi@gmail.com` (temporary, until the domain mailbox is ready); the contact card also offers an Open in Gmail link and a Copy address button for visitors without a mail app. Discovery calls are booked at `https://cal.com/theorganisedchaosco`.

## Hosting and domain

GoDaddy manages the domain registration and DNS. The repository's `CNAME` declares `theorganisedchaosco.com`, which is consistent with a GitHub Pages custom domain.

To confirm the deployment, inspect this repository's **Settings → Pages** for the publishing source, custom domain and HTTPS status, and GoDaddy's DNS records for the destination of the root domain and `www`. Domain registration and website hosting are separate services.

If GitHub Pages is the configured host, these files can be published directly from the configured branch/root; no application server or build step is necessary. Confirm the publishing source in the original repository, `untawalenishi-24/the-organised-chaos-co`, before deploying changes from a fork.

## Visual assets and fonts

The hero and story photographs are original images generated for this site. The cover logo and header wordmark are transparent PNGs cut from the original logo. Typography uses two self-hosted variable WOFF2 families, upright only: Cormorant Garamond for headings and Inter for text, on one four-step size scale (display, title, subtitle, lead) defined as CSS variables. No italics are used anywhere.

Font sources: [Cormorant Garamond](https://github.com/google/fonts/tree/main/ofl/cormorantgaramond) and [Inter](https://github.com/google/fonts/tree/main/ofl/inter). Their SIL Open Font License notices are included in `fonts/`.

## Validation

The redesign was exercised in Chromium at seven phone, tablet and desktop viewport sizes. Checks cover assets and fonts, complete scene traversal, direct controls, focused email actions, full-scroll overflow, touch gestures, mobile menus, reduced motion and operation without JavaScript. Twenty-two axe-core WCAG A/AA audits covered the visible scene panels and contact area without violations.
