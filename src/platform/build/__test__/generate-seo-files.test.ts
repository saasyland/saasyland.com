import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { CLIENT_DIR } from "~/src/platform/build-output"
import { generateSeoFiles } from "~/src/platform/build/generate-seo-files"
import { createGitRepository } from "~/src/platform/testing/lib/git-repository"
import { localeLinkTags } from "~/src/platform/testing/lib/locale-link-tags"
import { captureProgramOutput, withScriptArguments } from "~/src/platform/testing/lib/program-output"

import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"
import { localizePathname } from "~/src/integrations/use-intl/i18n.paths"

import { ENVIRONMENT } from "~/src/modules/_core/constants/api"
import { SECURITY_TXT_CONTENT } from "~/src/modules/_core/constants/security-txt"
import { NON_PRODUCTION_ROBOTS_TXT, PRODUCTION_ROBOTS_TXT, SITE_ICONS, SOCIAL_IMAGE, WEB_MANIFEST } from "~/src/modules/_core/constants/seo"
import { STATIC_HEADER_RULES } from "~/src/modules/_core/constants/static-headers"

import { blogFeedPath } from "~/src/lib/feed"
import { socialImagePath } from "~/src/lib/seo"
import { staticHeadersFile } from "~/src/lib/static-headers"

import { APP_URL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

type Environment = (typeof ENVIRONMENT)[keyof typeof ENVIRONMENT]

const COMMITTED_AT = "2026-12-01T12:00:00Z"
const COMMITTED_ON = "2026-12-01"
const STATIC_HEADERS_FILE = "_headers"
const CURATED_LLMS_TXT = "# SaaSy Land\n"
const THANKS_PATH = "/thanks"
const THANKS_AGAIN_PATH = "/thanks-again"
const THANKS_IMAGE = `${APP_URL}${socialImagePath(THANKS_PATH)}`
const FOREIGN_IMAGE = "https://images.example.com/thanks.png"
const FEED_LINK = /<link>(?<url>[^<]+)<\/link>/u
const PNG_SIGNATURE = Buffer.from("89504E470D0A1A0A", "hex")
const ICON_PATHS = [
  SITE_ICONS.FAVICON.PATH,
  SITE_ICONS.SVG.PATH,
  SITE_ICONS.APPLE_TOUCH.PATH,
  ...SITE_ICONS.MANIFEST.map(({ PATH }) => PATH),
  WEB_MANIFEST.PATH,
]
const SOCIAL_IMAGE_PATHS = [SOCIAL_IMAGE.SITE_PATH, socialImagePath(THANKS_PATH)]
const XML_PATHS = [ROUTES.SITEMAPS.PAGES, ...I18N.SUPPORTED_LOCALES.map((locale) => blogFeedPath(locale))]

const LISTED_PATHS: readonly string[] = [ROUTES.BLOG.INDEX]
const LISTED_PAGES = LISTED_PATHS.flatMap((pathname) =>
  I18N.SUPPORTED_LOCALES.map((locale) => ({ locale, pathname: localizePathname({ locale, pathname }) })),
)
const blogTitle = (locale: SupportedLocale): string => `The SaaSy Land blog for readers in ${locale}`
const blogDescription = (locale: SupportedLocale): string =>
  `Articles about building and selling a SaaS product with SaaSy Land, written for readers in ${locale}.`

const pageFile = (pathname: string): string => join(CLIENT_DIR, pathname, "index.html")
const meta = ({ content, name }: { content: string; name: string }): string => `<meta name="${name}" content="${content}">`
const socialImage = (url: string): string => `<meta property="og:image" content="${url}">`

const pageHtml = ({ head, lang = I18N.DEFAULT_LOCALE, title }: { head: readonly string[]; lang?: string; title: string }): string =>
  `<!doctype html><html lang="${lang}"><head><title>${title}</title><meta property="og:title" content="${title}">${head.join("")}</head><body></body></html>`

const blogIndexPage = ({
  described = true,
  locale,
  pathname,
}: {
  described?: boolean
  locale: SupportedLocale
  pathname: string
}): string =>
  pageHtml({
    head: [
      ...[meta({ content: blogDescription(locale), name: "description" })].filter(() => described),
      socialImage(`${APP_URL}${SOCIAL_IMAGE.SITE_PATH}`),
      localeLinkTags(pathname),
    ],
    lang: locale,
    title: blogTitle(locale),
  })

const thanksPage = ({ image, pathname }: { image: string; pathname: string }): string =>
  pageHtml({
    head: [meta({ content: "noindex", name: "robots" }), socialImage(image), `<link rel="canonical" href="${APP_URL}${pathname}">`],
    title: "Thank you for your order",
  })

const blogSources = (): Record<string, string> => ({
  "src/data/blog.ts": "export const BLOG_AUTHORS = []\n",
  ...Object.fromEntries(I18N.SUPPORTED_LOCALES.map((locale) => [`messages/${locale}/pages.blog.json`, '{ "title": "Blog" }\n'])),
})

const siteFiles = (): Record<string, string> => ({
  [join(CLIENT_DIR, ROUTES.LLMS_TXT)]: CURATED_LLMS_TXT,
  ...Object.fromEntries(LISTED_PAGES.map(({ locale, pathname }) => [pageFile(pathname), blogIndexPage({ locale, pathname })])),
  [pageFile(THANKS_PATH)]: thanksPage({ image: THANKS_IMAGE, pathname: THANKS_PATH }),
})

const createSite = ({ environment, files = {} }: { environment: Environment; files?: Readonly<Record<string, string>> }): string => {
  const repository = createGitRepository()

  for (const [file, source] of Object.entries(blogSources())) {
    repository.writeFile({ file, source })
  }

  repository.commit({ committedAt: COMMITTED_AT, subject: "feat(blog): write the blog page (#1)" })

  for (const [file, source] of Object.entries({ ...siteFiles(), ...files })) {
    repository.writeFile({ file, source })
  }

  withScriptArguments([environment])
  vi.useFakeTimers({ toFake: ["performance"] })

  return repository.path
}

const clientText = ({ path, root }: { path: string; root: string }): string => readFileSync(join(root, CLIENT_DIR, path), "utf8")

const writtenMessage = (environment: Environment): string =>
  `Wrote ${[...XML_PATHS, ROUTES.WELL_KNOWN.SECURITY_TXT, STATIC_HEADERS_FILE].join(", ")} and the ${environment} robots.txt with ${String(I18N.SUPPORTED_LOCALES.length)} of ${String(I18N.SUPPORTED_LOCALES.length + 1)} prerendered pages listed, ${String(ICON_PATHS.length)} icon files with the web app manifest and ${String(SOCIAL_IMAGE_PATHS.length)} social images in 0.0 s.\n`

afterEach(() => {
  vi.useRealTimers()
})

describe("generateSeoFiles", () => {
  it("writes the production robots.txt, sitemap, feeds, security.txt, headers, llms.txt, icons and social images", async () => {
    const root = createSite({ environment: ENVIRONMENT.PRODUCTION })
    const output = captureProgramOutput()

    await generateSeoFiles(root)

    expect(output.stdout()).toBe(writtenMessage(ENVIRONMENT.PRODUCTION))
    expect(clientText({ path: ROUTES.ROBOTS_TXT, root })).toBe(PRODUCTION_ROBOTS_TXT)
    expect(clientText({ path: STATIC_HEADERS_FILE, root })).toBe(staticHeadersFile(STATIC_HEADER_RULES))
    expect(clientText({ path: ROUTES.WELL_KNOWN.SECURITY_TXT, root })).toBe(SECURITY_TXT_CONTENT)
    expect(clientText({ path: ROUTES.SITEMAPS.PAGES, root })).toContain(
      `<loc>${APP_URL}${ROUTES.BLOG.INDEX}</loc>\n    <lastmod>${COMMITTED_ON}</lastmod>`,
    )
    expect(clientText({ path: ROUTES.SITEMAPS.PAGES, root })).not.toContain(THANKS_PATH)
    expect(
      I18N.SUPPORTED_LOCALES.map((locale) => FEED_LINK.exec(clientText({ path: blogFeedPath(locale), root }))?.groups?.["url"]),
    ).toStrictEqual(LISTED_PAGES.map(({ pathname }) => `${APP_URL}${pathname}`))
    expect(clientText({ path: ROUTES.LLMS_TXT, root })).toMatch(/^# SaaSy Land\n\n## Docs as Markdown\n/u)
    expect([...ICON_PATHS, ...SOCIAL_IMAGE_PATHS].filter((path) => !existsSync(join(root, CLIENT_DIR, path)))).toStrictEqual([])

    const pageCard = readFileSync(join(root, CLIENT_DIR, socialImagePath(THANKS_PATH)))

    expect(pageCard.subarray(0, PNG_SIGNATURE.length)).toStrictEqual(PNG_SIGNATURE)
  })

  it("writes a robots.txt that disallows every page outside production", async () => {
    const root = createSite({ environment: ENVIRONMENT.PREVIEW })
    const output = captureProgramOutput()

    await generateSeoFiles(root)

    expect(output.stdout()).toBe(writtenMessage(ENVIRONMENT.PREVIEW))
    expect(clientText({ path: ROUTES.ROBOTS_TXT, root })).toBe(NON_PRODUCTION_ROBOTS_TXT)
  })

  it("refuses a listed page whose search result would have no description", async () => {
    const root = createSite({
      environment: ENVIRONMENT.PRODUCTION,
      files: {
        [pageFile(ROUTES.BLOG.INDEX)]: blogIndexPage({ described: false, locale: I18N.DEFAULT_LOCALE, pathname: ROUTES.BLOG.INDEX }),
      },
    })

    await expect(generateSeoFiles(root)).rejects.toThrow(
      `Search results would cut, shorten or repeat the title or description of these pages, or show a localized page with the English one:\n${APP_URL}${ROUTES.BLOG.INDEX} has no search description`,
    )
    expect(existsSync(join(root, CLIENT_DIR, ROUTES.ROBOTS_TXT))).toBe(false)
  })

  it("refuses a social image on another origin", async () => {
    const root = createSite({
      environment: ENVIRONMENT.PRODUCTION,
      files: { [pageFile(THANKS_PATH)]: thanksPage({ image: FOREIGN_IMAGE, pathname: THANKS_PATH }) },
    })

    await expect(generateSeoFiles(root)).rejects.toThrow(`Social image ${FOREIGN_IMAGE} is not on ${APP_URL}.`)
  })

  it("refuses two pages that name one social image", async () => {
    const root = createSite({
      environment: ENVIRONMENT.PRODUCTION,
      files: { [pageFile(THANKS_AGAIN_PATH)]: thanksPage({ image: THANKS_IMAGE, pathname: THANKS_AGAIN_PATH }) },
    })

    await expect(generateSeoFiles(root)).rejects.toThrow(`Two prerendered pages name the social image ${socialImagePath(THANKS_PATH)}.`)
    expect(existsSync(join(root, CLIENT_DIR, SOCIAL_IMAGE.SITE_PATH))).toBe(false)
  })
})
