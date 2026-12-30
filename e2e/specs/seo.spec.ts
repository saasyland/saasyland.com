import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { globSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { isDeepStrictEqual } from "node:util"
import { createTranslator } from "use-intl"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"
import { localeOfPath, localizePathname } from "~/src/integrations/use-intl/i18n.paths"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { BUILD } from "~/src/modules/_core/constants/build"
import { ELEMENT_IDS } from "~/src/modules/_core/constants/element-ids"
import { HTTP } from "~/src/modules/_core/constants/http"
import { MOVED_PAGES } from "~/src/modules/_core/constants/moved-pages"
import { PRICING } from "~/src/modules/_core/constants/pricing"
import { PROGRAMS } from "~/src/modules/_core/constants/programs"
import { ROBOTS_TXT } from "~/src/modules/_core/constants/robots-txt"
import { SEO } from "~/src/modules/_core/constants/seo"
import { SITE_ICONS } from "~/src/modules/_core/constants/site-icons"
import { TIME } from "~/src/modules/_core/constants/time"
import { WEB_MANIFEST } from "~/src/modules/_core/constants/web-manifest"
import { iconSizes } from "~/src/modules/_core/utils/seo"
import {
  LICENSE_TEST_PRICES,
  LICENSE_TEST_REGIONAL_BANDS,
  TEST_REGIONAL_COUNTRY,
  testRegionalPrice,
} from "~/src/modules/license/__test__/fixtures/polar-product"
import { LICENSE } from "~/src/modules/license/license.constants"

import { readPageHead } from "~/src/lib/build/page-head"
import { securityTxt } from "~/src/lib/build/security-txt"
import { codeUnitOrder } from "~/src/lib/collections/sort-order"
import { toScriptJson } from "~/src/lib/encoding/script-json"
import { systemExecutable } from "~/src/lib/programs/executables"
import { readJson } from "~/src/lib/programs/read-json"
import { isNoindexRoute, toOpenGraphLocale } from "~/src/lib/seo/seo"
import { isIndexable, listedPages } from "~/src/lib/seo/sitemap"
import { isoDate } from "~/src/lib/time/iso-date"

import { BLOG_POST } from "~/e2e/data/content"
import { e2eZodSchemas } from "~/e2e/e2e.zod"
import { collapse, readerText } from "~/e2e/fixtures/reader-text"
import { nodesOf, structuredDataNodes } from "~/e2e/fixtures/structured-data"
import { expect, test } from "~/e2e/fixtures/test"
import { APP_URL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const LOCATION = /<loc>(?<url>[^<]+)<\/loc>/gu
const PNG_WIDTH_OFFSET = 16
const PNG_HEIGHT_OFFSET = 20
const PLAIN_TEXT_UTF8 = /^text\/plain;\s*charset=utf-8$/iu

const SHARED_PAGES = [ROUTES.HOME, `${ROUTES.DOCS.INDEX}/conventions/files-and-naming`, BLOG_POST].flatMap((path) => [
  path,
  `/ja-JP${path === ROUTES.HOME ? "" : path}`,
])

const REGIONAL_BAND = LICENSE_TEST_REGIONAL_BANDS.find(({ countries }) => countries.some((country) => country === TEST_REGIONAL_COUNTRY))
const PERCENT_BASIS_POINTS = 10_000

const VISITORS = [
  { headers: {}, name: "at the regular price", priceOf: (listPrice: number) => listPrice, regional: false },
  {
    headers: { [HTTP.HEADER.COUNTRY]: TEST_REGIONAL_COUNTRY },
    name: "with a regional discount",
    priceOf: (listPrice: number) => testRegionalPrice({ country: TEST_REGIONAL_COUNTRY, price: listPrice }),
    regional: true,
  },
] as const

const copyFile = ({ locale, namespace }: { readonly locale: I18n["locale"]; readonly namespace: string }): string =>
  `messages/${locale}/${namespace}.json`

interface Requester {
  get: (path: string) => Promise<{ status: () => number; text: () => Promise<string> }>
}

const readSitemap = async ({ path = ROUTES.SITEMAPS.PAGES, request }: { readonly path?: string; readonly request: Requester }) => {
  const response = await request.get(path)
  expect(response.status()).toBe(HTTP.STATUS.OK)

  const text = await response.text()

  return Array.from(text.matchAll(LOCATION), (match) => match.groups?.["url"] ?? "")
}

const readSitemaps = async (request: Requester) => {
  const sitemaps = await readSitemap({ path: ROUTES.SITEMAPS.INDEX, request })
  const lists = await Promise.all(sitemaps.map((url) => readSitemap({ path: new URL(url).pathname, request })))

  return lists.flat()
}

test("the sitemap index names the pages' sitemap first, and the index and every sitemap it names answer as UTF-8 XML", async ({
  request,
}) => {
  const sitemaps = await readSitemap({ path: ROUTES.SITEMAPS.INDEX, request })

  const [firstSitemap] = sitemaps

  expect(firstSitemap).toBe(`${APP_URL}${ROUTES.SITEMAPS.PAGES}`)
  for (const path of [ROUTES.SITEMAPS.INDEX, ...sitemaps.map((url) => new URL(url).pathname)]) {
    const response = await request.get(path)

    expect(response.status()).toBe(HTTP.STATUS.OK)
    expect(response.headers()["content-type"]).toBe(SEO.SITEMAP_CONTENT_TYPE)
  }
})

test("the sitemap lists every prerendered page that allows indexing and nothing else", async ({ request }) => {
  const listed = await readSitemap({ request })
  const pages = globSync("**/index.html", { cwd: BUILD.CLIENT_DIRECTORY }).map((file) =>
    readPageHead(readFileSync(join(BUILD.CLIENT_DIRECTORY, file), "utf8")),
  )
  const expected = listedPages({ pages, robotsTxt: ROBOTS_TXT.PRODUCTION }).map(({ canonical }) => canonical)
  const unindexed = new Set(pages.filter(({ robots }) => !isIndexable(robots)).map(({ canonical }) => canonical))

  expect(listed.toSorted(codeUnitOrder)).toStrictEqual(expected.toSorted(codeUnitOrder))
  expect(listed).toContain(`${APP_URL}${ROUTES.HOME}`)
  expect(listed.filter((url) => unindexed.has(url))).toStrictEqual([])
})

const DATED_ENTRY = /<(?<kind>url|sitemap)>\s*<loc>(?<url>[^<]+)<\/loc>\s*(?:<lastmod>(?<lastmod>[^<]+)<\/lastmod>)?/gu
const W3C_DATE = /^\d{4}-\d{2}-\d{2}$/u

const readDates = async ({ path, request }: { readonly path: string; readonly request: Requester }): Promise<Map<string, string>> => {
  const response = await request.get(path)
  const text = await response.text()

  return new Map(Array.from(text.matchAll(DATED_ENTRY), ({ groups }) => [groups?.["url"] ?? "", groups?.["lastmod"] ?? ""]))
}

const builtCommitDay = (): string => {
  const seconds = execFileSync(systemExecutable({ name: PROGRAMS.SYSTEM.GIT }), ["show", "--no-patch", "--format=%ct", "HEAD"], {
    encoding: "utf8",
  }).trim()

  return isoDate(Number(seconds) * TIME.MILLISECONDS_PER_SECOND)
}

test("every page of the sitemap carries the day its content last changed, and the index dates each sitemap by the newest of its pages", async ({
  request,
}) => {
  const pages = await readDates({ path: ROUTES.SITEMAPS.PAGES, request })
  const days = [...pages.values()]
  const courseDates = await readDates({ path: ROUTES.SITEMAPS.COURSES, request })
  const courseDays = [...courseDates.values()]
  const index = await readDates({ path: ROUTES.SITEMAPS.INDEX, request })
  const lastCommit = builtCommitDay()

  expect(pages.size).toBeGreaterThan(0)
  expect(days.filter((day) => !W3C_DATE.test(day) || day > lastCommit)).toStrictEqual([])
  expect(index.get(`${APP_URL}${ROUTES.SITEMAPS.PAGES}`)).toBe(days.toSorted(codeUnitOrder).at(-1))
  expect(index.get(`${APP_URL}${ROUTES.SITEMAPS.COURSES}`)).toBe(courseDays.toSorted(codeUnitOrder).at(-1))
})

const URL_ENTRY = /<url>(?<entry>[\s\S]*?)<\/url>/gu
const ENTRY_LOCATION = /<loc>(?<url>[^<]+)<\/loc>/u
const ALTERNATE_ENTRY = /<xhtml:link rel="alternate" hreflang="(?<hreflang>[^"]+)" href="(?<href>[^"]+)"\/>/gu
const REDIRECT_LINK = /<a\b[^>]*\bhref="[^"]*[?&]redirect=[^"]*"[^>]*>/gu
const INTERNAL_LINK = /<a\b[^>]*\bhref="(?<href>\/(?!\/)[^"]*)"[^>]*>/gu
const LOCALIZED_DOCS_PAGE = "/de-DE/docs/testing/unit-tests"

const clusters = (xml: string): Map<string, string[]> =>
  new Map(
    Array.from(xml.matchAll(URL_ENTRY), ({ groups }) => {
      const entry = groups?.["entry"] ?? ""
      const alternates = Array.from(entry.matchAll(ALTERNATE_ENTRY), (match) => `${match.groups?.["hreflang"]} ${match.groups?.["href"]}`)

      return [ENTRY_LOCATION.exec(entry)?.groups?.["url"] ?? "", alternates.toSorted(codeUnitOrder)]
    }),
  )

test("every page of the sitemap names itself, an x-default and the same alternates as each alternate it names, without a trailing slash", async ({
  request,
}) => {
  const response = await request.get(ROUTES.SITEMAPS.PAGES)
  const listed = clusters(await response.text())
  const problems = Array.from(listed, ([url, alternates]) => {
    const hrefs = alternates.map((alternate) => {
      const [, href = ""] = alternate.split(" ")

      return href
    })
    const strays = hrefs.filter((href) => !isDeepStrictEqual(listed.get(href), alternates))
    const slashed = [url, ...hrefs].filter((href) => new URL(href).pathname !== ROUTES.HOME && href.endsWith("/"))

    return {
      selfNamed: hrefs.includes(url),
      slashed,
      strays,
      url,
      xDefault: alternates.some((alternate) => alternate.startsWith(`${I18N.X_DEFAULT_HREFLANG} `)),
    }
  }).filter(({ selfNamed, slashed, strays, xDefault }) => !selfNamed || !xDefault || slashed.length > 0 || strays.length > 0)

  expect(listed.size).toBeGreaterThan(I18N.SUPPORTED_LOCALES.length)
  expect(problems).toStrictEqual([])
})

test(`${LOCALIZED_DOCS_PAGE} keeps its canonical and language alternates after it hydrates, as a crawler that renders it sees them`, async ({
  appPage,
  page,
  request,
}) => {
  const response = await request.get(LOCALIZED_DOCS_PAGE)
  const served = readPageHead(await response.text())
  await page.goto(LOCALIZED_DOCS_PAGE)
  await appPage.waitForAppReady()
  const rendered = readPageHead(await page.content())

  expect(rendered.canonical).toBe(`${APP_URL}${LOCALIZED_DOCS_PAGE}`)
  expect(rendered.lang).toBe(served.lang)
  expect(rendered.alternates).toStrictEqual(served.alternates)
})

test("every prerendered link that carries a redirect back is nofollow, so crawlers do not queue its sign-in variants", () => {
  const links = globSync("**/index.html", { cwd: BUILD.CLIENT_DIRECTORY }).flatMap(
    (file) => readFileSync(join(BUILD.CLIENT_DIRECTORY, file), "utf8").match(REDIRECT_LINK) ?? [],
  )

  expect(links.length).toBeGreaterThan(0)
  expect(links.filter((link) => !link.includes(`rel="${SEO.NOFOLLOW}"`))).toStrictEqual([])
})

test("every prerendered link to a page kept out of search results, such as sign-in or the licence page, is nofollow", () => {
  const links = globSync("**/index.html", { cwd: BUILD.CLIENT_DIRECTORY }).flatMap((file) =>
    [...readFileSync(join(BUILD.CLIENT_DIRECTORY, file), "utf8").matchAll(INTERNAL_LINK)].filter(({ groups }) =>
      isNoindexRoute(groups?.["href"] ?? ROUTES.HOME),
    ),
  )

  expect(links.length).toBeGreaterThan(0)
  expect(links.map(([link]) => link).filter((link) => !link.includes(`rel="${SEO.NOFOLLOW}"`))).toStrictEqual([])
})

for (const locale of I18N.SUPPORTED_LOCALES) {
  test(`every page the sitemaps list in ${locale} answers 200 without a redirect, and none keeps itself out of search results`, async ({
    request,
  }) => {
    const listed = await readSitemaps(request)
    const prerendered = new Set(await readSitemap({ request }))
    const urls = listed.filter((url) => localeOfPath(new URL(url).pathname) === locale)
    const answers = await Array.fromAsync(urls, async (url) => {
      const response = await request.get(new URL(url).pathname, { maxRedirects: 0 })
      const html = await response.text()

      return { indexable: response.ok() && isIndexable(readPageHead(html).robots), status: response.status(), url }
    })

    expect(urls.some((url) => prerendered.has(url))).toBe(true)
    expect(urls.some((url) => !prerendered.has(url))).toBe(true)
    expect(answers.filter(({ indexable, status }) => !indexable || status !== HTTP.STATUS.OK)).toStrictEqual([])
  })
}

const metaTags = (key: string): RegExp => new RegExp(`<meta[^>]*(?:property|name)="${key}"[^>]*>`, "gu")
const CONTENT_ATTRIBUTE = /\bcontent="(?<content>[^"]*)"/u

const metaContents = ({ html, key }: { readonly html: string; readonly key: string }): string[] =>
  Array.from(
    html.slice(0, html.indexOf("</head>")).matchAll(metaTags(key)),
    ([tag]) => CONTENT_ATTRIBUTE.exec(tag)?.groups?.["content"] ?? "",
  )

test("every prerendered page names its social image, a large Twitter card and its locale with every other locale as an alternate", () => {
  const files = globSync("**/index.html", { cwd: BUILD.CLIENT_DIRECTORY })
  const problems = files.flatMap((file) => {
    const html = readFileSync(join(BUILD.CLIENT_DIRECTORY, file), "utf8")
    const { image, lang } = readPageHead(html)
    const others = I18N.SUPPORTED_LOCALES.filter((locale) => locale !== lang).map((locale) => toOpenGraphLocale(locale))
    const found = {
      alternates: metaContents({ html, key: "og:locale:alternate" }).toSorted(codeUnitOrder),
      card: metaContents({ html, key: "twitter:card" }),
      locale: metaContents({ html, key: "og:locale" }),
      twitterImage: metaContents({ html, key: "twitter:image" }),
    }
    const expected = {
      alternates: others.toSorted(codeUnitOrder),
      card: [SEO.SOCIAL_IMAGE.TWITTER_CARD],
      locale: [toOpenGraphLocale(lang)],
      twitterImage: [image],
    }

    return isDeepStrictEqual(found, expected) ? [] : [file]
  })

  expect(files.length).toBeGreaterThan(0)
  expect(problems).toStrictEqual([])
})

test("a build for a mode other than production serves a robots.txt that keeps crawlers off the whole site", async ({ request }) => {
  const response = await request.get(ROUTES.ROBOTS_TXT, { maxRedirects: 0 })

  expect(response.status()).toBe(HTTP.STATUS.OK)
  expect(await response.text()).toBe(ROBOTS_TXT.NON_PRODUCTION)
})

for (const [from, page] of Object.entries(MOVED_PAGES)) {
  for (const locale of [I18N.DEFAULT_LOCALE, I18N.SUPPORTED_LOCALE.UK_UA] as const) {
    const path = localizePathname({ locale, pathname: from })
    const { hash, pathname } = new URL(page, APP_URL)
    const successor = localizePathname({ locale, pathname })

    test(`${path}, an address that moved, answers 301 with the address of ${successor}`, async ({ origin, request }) => {
      const response = await request.get(path, { headers: { accept: "text/html" }, maxRedirects: 0 })
      const location = new URL(response.headers()["location"] ?? "", origin)

      expect(response.status()).toBe(HTTP.STATUS.MOVED_PERMANENTLY)
      expect(`${location.pathname}${location.hash}`).toBe(`${successor}${hash}`)
      await expect(await request.get(successor)).toBeOK()
    })
  }
}

const REDIRECT_LOCALE = I18N.SUPPORTED_LOCALE.DE_DE

const canonicalRedirects = (pathname: string): (readonly [string, string])[] => {
  const localized = localizePathname({ locale: REDIRECT_LOCALE, pathname })
  const redirects: (readonly [string, string])[] = [
    [`${localized}/`, localized],
    [`/${I18N.DEFAULT_LOCALE}${pathname === ROUTES.HOME ? "" : pathname}`, pathname],
  ]

  return pathname === ROUTES.HOME ? redirects : [...redirects, [`${pathname}/`, pathname]]
}

const CANONICAL_REDIRECTS = [ROUTES.HOME, ROUTES.FEATURES].flatMap((pathname) => canonicalRedirects(pathname))

for (const [path, canonical] of CANONICAL_REDIRECTS) {
  test(`${path} answers 308 with ${canonical}, for a browser and for any other client`, async ({ origin, request }) => {
    for (const accept of ["text/html", "*/*"]) {
      const response = await request.get(path, { headers: { accept }, maxRedirects: 0 })

      expect([response.status(), new URL(response.headers()["location"] ?? "", origin).pathname], accept).toStrictEqual([
        HTTP.STATUS.PERMANENT_REDIRECT,
        canonical,
      ])
    }
  })
}

test("serves security.txt as UTF-8 plain text at its well-known path, without a redirect", async ({ request }) => {
  const response = await request.get(ROUTES.WELL_KNOWN.SECURITY_TXT, { maxRedirects: 0 })

  expect(response.status()).toBe(HTTP.STATUS.OK)
  expect(response.headers()["content-type"]).toMatch(PLAIN_TEXT_UTF8)
  expect(await response.text()).toBe(securityTxt())
})

test("the prerendered home page describes the organisation in structured data", async ({ request }) => {
  const html = toScriptJson(SEO.SITE_STRUCTURED_DATA)
  const response = await request.get(ROUTES.HOME)

  expect(response.status()).toBe(HTTP.STATUS.OK)
  expect(await response.text()).toContain(`<script type="${HTTP.CONTENT_TYPE.LD_JSON}">${html}</script>`)
})

test("every tier's offer on the home page of each locale names the return policy that the page's organisation declares, by its identifier alone", async ({
  request,
}) => {
  for (const locale of I18N.SUPPORTED_LOCALES) {
    const response = await request.get(localizePathname({ locale, pathname: ROUTES.HOME }))
    const html = await response.text()
    const nodes = structuredDataNodes(html)
    const policies = nodesOf({ nodes, schema: e2eZodSchemas.returnPolicyOwner }).map(
      ({ hasMerchantReturnPolicy }) => hasMerchantReturnPolicy["@id"],
    )
    const references = nodesOf({ nodes, schema: e2eZodSchemas.productOffer }).map(({ offers }) => offers.hasMerchantReturnPolicy["@id"])

    const [policy] = policies

    expect(policies, locale).toHaveLength(1)
    expect(references, locale).toStrictEqual(LICENSE.TIERS.map(() => policy))
  }
})

test("serves the organisation's logo at the size its structured data declares", async ({ request }) => {
  const response = await request.get(SEO.ORGANIZATION_LOGO.PATH)
  const png = await response.body()

  expect(response.status()).toBe(HTTP.STATUS.OK)
  expect(response.headers()["content-type"]).toBe(SEO.SOCIAL_IMAGE.TYPE)
  expect([png.readUInt32BE(PNG_WIDTH_OFFSET), png.readUInt32BE(PNG_HEIGHT_OFFSET)]).toStrictEqual([
    SEO.ORGANIZATION_LOGO.SIZE,
    SEO.ORGANIZATION_LOGO.SIZE,
  ])
})

test("serves the icons every page links and a manifest whose icons the site serves at the sizes it declares", async ({ request }) => {
  const icons = [
    { path: SITE_ICONS.FAVICON.PATH, type: SITE_ICONS.FAVICON.TYPE },
    { path: SITE_ICONS.SVG.PATH, type: SITE_ICONS.SVG.TYPE },
    { path: SITE_ICONS.APPLE_TOUCH.PATH, type: SEO.SOCIAL_IMAGE.TYPE },
  ]

  for (const { path, type } of icons) {
    const response = await request.get(path, { maxRedirects: 0 })

    expect([response.status(), response.headers()["content-type"]], path).toStrictEqual([HTTP.STATUS.OK, type])
  }

  const manifest = await request.get(WEB_MANIFEST.PATH, { maxRedirects: 0 })

  expect([manifest.status(), manifest.headers()["content-type"]]).toStrictEqual([HTTP.STATUS.OK, WEB_MANIFEST.TYPE])
  for (const { sizes, src, type } of e2eZodSchemas.manifest.parse(await manifest.json()).icons) {
    const response = await request.get(src)
    const png = await response.body()
    const width = png.readUInt32BE(PNG_WIDTH_OFFSET)

    expect([response.headers()["content-type"], iconSizes(width), png.readUInt32BE(PNG_HEIGHT_OFFSET)], src).toStrictEqual([
      type,
      sizes,
      width,
    ])
  }
})

for (const path of SHARED_PAGES) {
  test(`${path} names a social image in its own language that the site serves`, async ({ page, request }) => {
    await page.goto(path)
    const content = (selector: string) => page.locator(`head > meta[${selector}]`).getAttribute("content")
    const [image, title, alt, lang] = await Promise.all([
      content('property="og:image"'),
      content('property="og:title"'),
      content('property="og:image:alt"'),
      page.locator("html").getAttribute("lang"),
    ])

    expect(image).toMatch(new RegExp(`^${APP_URL}/images/og/.+\\.${SEO.SOCIAL_IMAGE.FORMAT}$`, "u"))
    assert.ok(image)
    assert.ok(title)
    expect(alt).toContain(title)
    expect(path.startsWith("/ja-JP")).toBe(lang === I18N.SUPPORTED_LOCALE.JA_JP)
    await expect(page.locator('head > meta[name="twitter:image"]')).toHaveAttribute("content", image)
    await expect(page.locator('head > meta[name="twitter:card"]')).toHaveAttribute("content", SEO.SOCIAL_IMAGE.TWITTER_CARD)
    await expect(page.locator('head > meta[property="og:image:width"]')).toHaveAttribute("content", String(SEO.SOCIAL_IMAGE.WIDTH))
    await expect(page.locator('head > meta[property="og:image:height"]')).toHaveAttribute("content", String(SEO.SOCIAL_IMAGE.HEIGHT))

    const response = await request.get(new URL(image).pathname)
    const png = await response.body()
    expect(response.status()).toBe(HTTP.STATUS.OK)
    expect(response.headers()["content-type"]).toBe(SEO.SOCIAL_IMAGE.TYPE)
    expect([png.readUInt32BE(PNG_WIDTH_OFFSET), png.readUInt32BE(PNG_HEIGHT_OFFSET)]).toStrictEqual([
      SEO.SOCIAL_IMAGE.WIDTH,
      SEO.SOCIAL_IMAGE.HEIGHT,
    ])
  })
}

for (const locale of I18N.SUPPORTED_LOCALES) {
  const home = localizePathname({ locale, pathname: ROUTES.HOME })
  const pricing = readJson({
    path: copyFile({ locale, namespace: NAMESPACES.COMPONENTS.CUSTOM.PRICING }),
    schema: e2eZodSchemas.pricingCopy,
  })
  const landing = readJson({ path: copyFile({ locale, namespace: NAMESPACES.PAGES.LANDING.INDEX }), schema: e2eZodSchemas.landingCopy })
  const featureAnswers = globSync(`messages/${locale}/pages.landing.faq.*.json`).flatMap((file) => {
    const { items } = readJson({ path: file, schema: e2eZodSchemas.featureFaq })

    return Object.values(items).filter(({ answer }) => answer)
  })
  const { consulting } = readJson({
    path: copyFile({ locale, namespace: NAMESPACES.PAGES.LANDING.PRICING.LICENSE }),
    schema: e2eZodSchemas.consultingCopy,
  })
  const price = (amount: number): string => new Intl.NumberFormat(locale, I18N.FORMATS.number.price).format(amount)
  const offer = createTranslator({ locale, messages: { offer: pricing.regional.offer } }).markup("offer", {
    percent: () => new Intl.NumberFormat(locale, { style: "percent" }).format((REGIONAL_BAND?.basisPoints ?? 0) / PERCENT_BASIS_POINTS),
    region: () => new Intl.DisplayNames([locale], { type: "region" }).of(TEST_REGIONAL_COUNTRY) ?? "",
  })

  for (const visitor of VISITORS) {
    test(`${home} reads as text, ${visitor.name}, with each price beside its label and regional copy only for a regional buyer`, async ({
      page,
      request,
    }) => {
      const response = await request.get(home, { headers: visitor.headers })
      const text = await readerText({ html: await response.text(), page })
      expect(response.status()).toBe(HTTP.STATUS.OK)
      expect(text.includes(collapse(offer))).toBe(visitor.regional)
      for (const tier of LICENSE.TIERS) {
        const amount = visitor.priceOf(LICENSE_TEST_PRICES[tier])
        expect(text).toContain(collapse(`${price(amount)} ${pricing.tiers[tier].period}`))
        expect(text.includes(collapse(`${pricing.tiers[tier].period} ${pricing.regional.label}`))).toBe(visitor.regional)
      }

      expect(text).toContain(collapse(`${price(PRICING.CONSULTING_HOURLY_RATE)} ${consulting.period}`))
    })
  }

  test(`${home} carries every FAQ answer in its prerendered text, open or collapsed`, async ({ appPage, page, request }) => {
    const response = await request.get(home)
    const text = await readerText({ html: await response.text(), page })
    await page.goto(home)
    await appPage.waitForAppReady()
    const answers = await page.locator(`#${ELEMENT_IDS.MARKETING_SECTION.FAQ} [data-slot="accordion-content"]`).allTextContents()

    expect(answers).toHaveLength(Object.keys(landing.faq.items).length + featureAnswers.length)
    for (const answer of answers) {
      expect(collapse(answer)).not.toBe("")
      expect(text).toContain(collapse(answer))
    }
  })
}
