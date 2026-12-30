import { FLOW_FEATURE, FLOW_STATUS } from "~/e2e/data/flows"
import type { E2e } from "~/e2e/e2e.types"

export const CORE_FLOWS = [
  {
    feature: FLOW_FEATURE.CONTENT,
    id: "landing-page",
    outcome:
      "The landing page renders its hero, navigation and call to action, and Pricing leads to sign-up without reloading the document",
    status: FLOW_STATUS.COVERED,
    tests: [
      { spec: "landing.spec.ts", title: "landing page › renders hero, navigation, and primary CTA" },
      {
        spec: "landing.spec.ts",
        title: "server rendering and client navigation › pricing navigates to sign-up without reloading the document",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.CONTENT,
    id: "cli-configurator",
    outcome:
      "The configurator's command, output and clipboard follow every answer, and options not generated yet, alone or with the chosen answers, stay disabled and say why",
    status: FLOW_STATUS.COVERED,
    tests: [
      { spec: "cli-configurator.spec.ts", title: "the command, the output and the clipboard follow every answer" },
      {
        spec: "cli-configurator.spec.ts",
        title: "pressing an option the templates do not generate yet changes nothing, and every reader hears it is disabled and why",
      },
      {
        spec: "cli-configurator.spec.ts",
        title:
          "an answer the templates do not generate with the chosen answers yet stays in place, disabled, and names the answer it waits for",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.CONTENT,
    id: "install-command",
    outcome: "The hero's install command follows the chosen package manager",
    status: FLOW_STATUS.COVERED,
    tests: [{ spec: "landing-controls.spec.ts", title: "hero install command follows the selected package manager" }],
  },
  {
    feature: FLOW_FEATURE.CONTENT,
    id: "site-header",
    outcome:
      "Every public page has the same header links in the same place, marks the current section and keeps one header, unmoved, through client navigation",
    status: FLOW_STATUS.COVERED,
    tests: [
      { spec: "navigation.spec.ts", title: "the site header's links › lists the same links in the same order on every public page" },
      { spec: "navigation.spec.ts", title: "the site header's links › marks Docs as the current section on /docs/conventions/components" },
      {
        spec: "navigation.spec.ts",
        title: "one site header › keeps the same header element through client navigations from the landing page to the docs and back",
      },
      {
        spec: "navigation.spec.ts",
        title:
          "the site header's place › keeps the header in one place in every frame of the client navigations from the landing page to the docs and on to the blog",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.CONTENT,
    id: "phone-menu",
    outcome:
      "On a phone the menu opens on the first press, also before the page's scripts have run, keeps the keyboard and assistive technology inside it, slides in on the compositor and closes from its button, Escape or a link",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "navigation.spec.ts",
        title:
          "the phone menu before the page's scripts have run › opens on the first press with its links, focus on its close button and the page locked in place, and closes again",
      },
      {
        spec: "navigation.spec.ts",
        title: "the phone menu › is a modal: focus moves to its close button and Tab stays inside, with nothing made inert",
      },
      {
        spec: "navigation.spec.ts",
        title: "the phone menu › returns focus to the menu button after Escape and after its close button",
      },
      {
        spec: "navigation.spec.ts",
        title: "the phone menu › is all that assistive technology reaches while it is open, and gives the page back once it closes",
      },
      {
        spec: "navigation.spec.ts",
        title: "the phone menu › slides its links in with opacity and translate alone, and not at all for reduced motion",
      },
      { spec: "landing-controls.spec.ts", title: "mobile menu closes with Escape and after choosing the pricing section" },
    ],
  },
  {
    feature: FLOW_FEATURE.CONTENT,
    id: "back-to-top",
    outcome:
      "Back to top shows past half a screen only while the visitor scrolls up, stays reachable from the keyboard, and returns to the page heading",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "landing-controls.spec.ts",
        title:
          "back to top appears past half a screen while the visitor scrolls up, keeps out of the way while they read on, and returns smoothly to the page heading",
      },
      {
        spec: "landing-controls.spec.ts",
        title: "back to top stays reachable from the keyboard while it keeps out of the way, and shows itself when focused",
      },
      { spec: "landing-controls.spec.ts", title: "back to top jumps straight to the top for reduced motion" },
    ],
  },
  {
    feature: FLOW_FEATURE.CONTENT,
    id: "accessible-pages",
    outcome: "The public pages and both workspaces meet WCAG 2.2 AA in the light and dark themes",
    status: FLOW_STATUS.COVERED,
    tests: [
      { spec: "accessibility.spec.ts", title: "/ meets WCAG 2.2 AA in the light theme" },
      { spec: "accessibility.spec.ts", title: "/ meets WCAG 2.2 AA in the dark theme" },
      { spec: "workspaces.spec.ts", title: "/admin meets WCAG 2.2 AA in the light and the dark theme for the admin" },
      { spec: "workspaces.spec.ts", title: "/app meets WCAG 2.2 AA in the light and the dark theme for the customer" },
    ],
  },
  {
    feature: FLOW_FEATURE.CONTENT,
    id: "not-found",
    outcome: "A missing page answers 404 with the titled not-found page under the site header, also after a client navigation",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "not-found.spec.ts",
        title: "/this-page-does-not-exist answers 404 with the one titled not-found page under the site header",
      },
      {
        spec: "not-found.spec.ts",
        title: "/pl-PL/this-page-does-not-exist answers 404 with the one titled not-found page under the site header",
      },
      { spec: "not-found.spec.ts", title: "navigating to a missing page in the browser shows the same page and title" },
    ],
  },
  {
    feature: FLOW_FEATURE.CONTENT,
    id: "sitemap",
    outcome:
      "The sitemap index names the pages' sitemap and every sitemap a feature serves, each dated by its newest page, the pages' sitemap lists every indexable prerendered page with the day its content last changed, and every address in them answers 200 without a redirect",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "seo.spec.ts",
        title: "the sitemap index names the pages' sitemap first, and the index and every sitemap it names answer as UTF-8 XML",
      },
      { spec: "seo.spec.ts", title: "the sitemap lists every prerendered page that allows indexing and nothing else" },
      {
        spec: "seo.spec.ts",
        title:
          "every page of the sitemap carries the day its content last changed, and the index dates each sitemap by the newest of its pages",
      },
      { spec: "content-seo.spec.ts", title: "the sitemap dates every published blog post in every locale by its last update" },
      {
        spec: "seo.spec.ts",
        title: "every page the sitemaps list in en-US answers 200 without a redirect, and none keeps itself out of search results",
      },
      {
        spec: "seo.spec.ts",
        title: "every page the sitemaps list in ja-JP answers 200 without a redirect, and none keeps itself out of search results",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.CONTENT,
    id: "site-icons",
    outcome:
      "Every page links the favicon, the SVG and touch icons and a web app manifest, and the site serves each of them and the manifest's icons",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "seo.spec.ts",
        title: "serves the icons every page links and a manifest whose icons the site serves at the sizes it declares",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.CONTENT,
    id: "social-cards",
    outcome: "Each page names a social image in its own language that the site serves",
    status: FLOW_STATUS.COVERED,
    tests: [
      { spec: "seo.spec.ts", title: "/ names a social image in its own language that the site serves" },
      { spec: "seo.spec.ts", title: "/ja-JP names a social image in its own language that the site serves" },
    ],
  },
  {
    feature: FLOW_FEATURE.CONTENT,
    id: "stale-build",
    outcome: "A tab opened before a deploy lands on the page the visitor clicks, even when the deploy removed that page's code",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "stale-build.spec.ts",
        title: "a tab opened before a deploy › lands on the page a visitor clicks when the deploy removed that page's code",
      },
      {
        spec: "stale-build.spec.ts",
        title: "a tab opened before a deploy › lands on the page after a hover failed to preload the removed code",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.CONTENT,
    id: "missing-build-file",
    outcome:
      "A page whose entry script or stylesheet the browser holds as missing, as after asking for it while a deploy was spreading, fetches the file again, loads once more and works, and never loads again for a file that stays missing",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "missing-files.spec.ts",
        title:
          "a browser that holds a file of the page as missing, as one that asked for it while a deploy was spreading › fetches the entry script again past its cache, loads the page once more and runs it",
      },
      {
        spec: "missing-files.spec.ts",
        title:
          "a browser that holds a file of the page as missing, as one that asked for it while a deploy was spreading › fetches the page's stylesheet again past its cache, loads the page once more and styles it",
      },
      {
        spec: "missing-files.spec.ts",
        title:
          "a browser that holds a file of the page as missing, as one that asked for it while a deploy was spreading › leaves the page as it is, without loading it again, when the entry script stays missing",
      },
      {
        spec: "missing-files.spec.ts",
        title:
          "a visitor who leaves a page whose entry script is still loading › goes where they asked, and the page they left neither fetches the script again nor loads again",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.I18N,
    id: "canonical-redirects",
    outcome:
      "An address with a trailing slash or the default locale's prefix answers 308 with the page's canonical address, for a browser and for any other client",
    status: FLOW_STATUS.COVERED,
    tests: [
      { spec: "seo.spec.ts", title: "/de-DE/ answers 308 with /de-DE, for a browser and for any other client" },
      { spec: "seo.spec.ts", title: "/en-US answers 308 with /, for a browser and for any other client" },
      { spec: "seo.spec.ts", title: "/de-DE/features/ answers 308 with /de-DE/features, for a browser and for any other client" },
      { spec: "seo.spec.ts", title: "/en-US/features answers 308 with /features, for a browser and for any other client" },
      { spec: "seo.spec.ts", title: "/features/ answers 308 with /features, for a browser and for any other client" },
    ],
  },
  {
    feature: FLOW_FEATURE.I18N,
    id: "locale-routing",
    outcome: "A short or prefixed locale address opens the page in that language with its lang attribute and hreflang alternates",
    status: FLOW_STATUS.COVERED,
    tests: [
      { spec: "locales.spec.ts", title: "pl-PL: canonical language, mobile layout, and all legal documents" },
      { spec: "landing.spec.ts", title: "landing page › prefixed locale route renders localized landing page" },
    ],
  },
  {
    feature: FLOW_FEATURE.I18N,
    id: "language-switcher",
    outcome: "Choosing a language in the footer's switcher, the header's globe or the mobile menu opens the same page in that language",
    status: FLOW_STATUS.COVERED,
    tests: [
      { spec: "locales.spec.ts", title: "choosing a language in the footer's switcher opens the same page in that language" },
      { spec: "locales.spec.ts", title: "choosing a language in the header's globe opens the same page in that language" },
      { spec: "locales.spec.ts", title: "choosing a language in the mobile menu opens the same page in that language" },
    ],
  },
  {
    feature: FLOW_FEATURE.I18N,
    id: "language-suggestion",
    outcome:
      "A visitor whose browser prefers another of the site's languages finds a bar above the header from the first paint that offers the same page in it, worded in that language, and nothing on the page moves down; following or dismissing the offer ends it for good",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "locale-suggestion.spec.ts",
        title: "/ shows the offer above the header from the first paint and pushes nothing down while it loads",
      },
      {
        spec: "locale-suggestion.spec.ts",
        title:
          "/docs/getting-started/installation shows the offer above the header from the first paint and pushes nothing down while it loads",
      },
      {
        spec: "locale-suggestion.spec.ts",
        title: "a browser that prefers German is offered the English page in German, and the offer opens the German page",
      },
      { spec: "locale-suggestion.spec.ts", title: "a dismissed offer stays away after a reload" },
      { spec: "locale-suggestion.spec.ts", title: "Escape closes the offer from the keyboard" },
      { spec: "locale-suggestion.spec.ts", title: "a browser that prefers the page's language is offered nothing" },
      { spec: "locale-suggestion.spec.ts", title: "on a desktop the offer's close button ends where the header's last control ends" },
      {
        spec: "locale-suggestion.spec.ts",
        title: "on a phone › the offer is a single link above the header, with its close button over the menu button, and a tap closes it",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.SECURITY,
    id: "content-security-policy",
    outcome:
      "Every HTML response gets a new nonce in its policy and on each of its scripts, frames only Polar's checkout, and no page of any spec breaks the policy",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "content-security-policy.spec.ts",
        title: "content security policy › / gets a new nonce with every response, in its header and on every script",
      },
      {
        spec: "content-security-policy.spec.ts",
        title: "content security policy › /auth/sign-in gets a new nonce with every response, in its header and on every script",
      },
      { spec: "content-security-policy.spec.ts", title: "content security policy › the admin console runs under its policy" },
      {
        spec: "content-security-policy.spec.ts",
        title:
          "content security policy › a customer pays in Polar's checkout over the workspace under its policy, which frames only Polar's checkout",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.SECURITY,
    id: "edge-scripts",
    outcome: "A script the edge adds with the response's nonce runs, and one without it is blocked",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "edge-scripts.spec.ts",
        title: "on /, a script the edge adds with the header's nonce runs, and one without the nonce is blocked",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.SECURITY,
    id: "security-headers",
    outcome:
      "Every response carries X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Cross-Origin-Opener-Policy and Permissions-Policy",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "security-headers.spec.ts",
        title:
          "every response carries X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Cross-Origin-Opener-Policy and Permissions-Policy",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.SECURITY,
    id: "server-function-same-origin",
    outcome:
      "A server function answers a request that the browser says comes from this site, and refuses one from another site or a sibling subdomain, or one that says nothing of where it comes from",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "security-headers.spec.ts",
        title: "a server function answers a request from this site and refuses one from another site, a sibling subdomain included",
      },
    ],
  },
  {
    feature: FLOW_FEATURE.SECURITY,
    id: "hsts",
    outcome: "Every response over HTTPS carries Strict-Transport-Security",
    status: FLOW_STATUS.COVERED,
    tests: [
      {
        spec: "security-headers.spec.ts",
        title: "every response over HTTPS carries Strict-Transport-Security",
      },
    ],
  },
] as const satisfies readonly E2e["flow"][]
