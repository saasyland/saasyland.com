import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it, vi } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { localizePathname } from "~/src/integrations/use-intl/i18n.paths"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { BUILD } from "~/src/modules/_core/constants/build"
import { ENVIRONMENT } from "~/src/modules/_core/constants/environment"
import { ROBOTS_TXT } from "~/src/modules/_core/constants/robots-txt"
import { SEO } from "~/src/modules/_core/constants/seo"
import { SITE_ICONS } from "~/src/modules/_core/constants/site-icons"
import { STATIC_HEADERS } from "~/src/modules/_core/constants/static-headers"
import { WEB_MANIFEST } from "~/src/modules/_core/constants/web-manifest"
import type { Environment } from "~/src/modules/_core/types/environment"

import { generateSeoFiles } from "~/src/lib/build/generate-seo-files"
import { securityTxt } from "~/src/lib/build/security-txt"
import { staticHeadersFile } from "~/src/lib/build/static-headers"
import { blogFeedPath } from "~/src/lib/seo/feed"
import { socialImagePath } from "~/src/lib/seo/seo"
import { createGitRepository } from "~/src/lib/testing/lib/git-repository"
import { localeLinkTags } from "~/src/lib/testing/lib/locale-link-tags"
import { captureProgramOutput, withScriptArguments } from "~/src/lib/testing/lib/program-output"

import { APP_URL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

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
  ...WEB_MANIFEST.ICONS.map(({ PATH }) => PATH),
  WEB_MANIFEST.PATH,
]
const SOCIAL_IMAGE_PATHS = [SEO.SOCIAL_IMAGE.SITE_PATH, socialImagePath(THANKS_PATH)]
const XML_PATHS = [ROUTES.SITEMAPS.PAGES, ...I18N.SUPPORTED_LOCALES.map((locale) => blogFeedPath(locale))]

const LISTED_PATHS: readonly string[] = [ROUTES.BLOG.INDEX]
const LISTED_PAGES = LISTED_PATHS.flatMap((pathname) =>
  I18N.SUPPORTED_LOCALES.map((locale) => ({ locale, pathname: localizePathname({ locale, pathname }) })),
)
const blogTitle = (locale: I18n["locale"]): string => `The SaaSy Land blog for readers in ${locale}`
const blogDescription = (locale: I18n["locale"]): string =>
  `Articles about building and selling a SaaS product with SaaSy Land, written for readers in ${locale}.`

const pageFile = (pathname: string): string => join(BUILD.CLIENT_DIRECTORY, pathname, "index.html")
const meta = ({ content, name }: { content: string; name: string }): string => `<meta name="${name}" content="${content}">`
const socialImage = (url: string): string => `<meta property="og:image" content="${url}">`

const pageHtml = ({ head, lang = I18N.DEFAULT_LOCALE, title }: { head: readonly string[]; lang?: string; title: string }): string =>
  `<!doctype html><html lang="${lang}"><head><title>${title}</title><meta property="og:title" content="${title}">${head.join("")}</head><body></body></html>`

const blogIndexPage = ({ described = true, locale, pathname }: { described?: boolean; locale: I18n["locale"]; pathname: string }): string =>
  pageHtml({
    head: [
      ...[meta({ content: blogDescription(locale), name: "description" })].filter(() => described),
      socialImage(`${APP_URL}${SEO.SOCIAL_IMAGE.SITE_PATH}`),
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
  "src/modules/_core/constants/blog.ts": "export const BLOG = {}\n",
  ...Object.fromEntries(I18N.SUPPORTED_LOCALES.map((locale) => [`messages/${locale}/pages.blog.json`, '{ "title": "Blog" }\n'])),
})

const siteFiles = (): Record<string, string> => ({
  [join(BUILD.CLIENT_DIRECTORY, ROUTES.LLMS_TXT)]: CURATED_LLMS_TXT,
  ...Object.fromEntries(LISTED_PAGES.map(({ locale, pathname }) => [pageFile(pathname), blogIndexPage({ locale, pathname })])),
  [pageFile(THANKS_PATH)]: thanksPage({ image: THANKS_IMAGE, pathname: THANKS_PATH }),
})

const createSite = ({
  environment,
  files = {},
}: {
  environment: Environment["name"]
  files?: Readonly<Record<string, string>>
}): string => {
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

const clientText = ({ path, root }: { path: string; root: string }): string =>
  readFileSync(join(root, BUILD.CLIENT_DIRECTORY, path), "utf8")

const writtenMessage = (environment: Environment["name"]): string =>
  `Wrote ${[...XML_PATHS, ROUTES.WELL_KNOWN.SECURITY_TXT, STATIC_HEADERS_FILE].join(", ")} and the ${environment} robots.txt with ${I18N.SUPPORTED_LOCALES.length} of ${I18N.SUPPORTED_LOCALES.length + 1} prerendered pages listed, ${ICON_PATHS.length} icon files with the web app manifest and ${SOCIAL_IMAGE_PATHS.length} social images in 0.0 s.\n`

describe(generateSeoFiles, () => {
  it("writes the production robots.txt, sitemap, feeds, security.txt, headers, llms.txt, icons and social images", async () => {
    const root = createSite({ environment: ENVIRONMENT.NAME.PRODUCTION })
    const output = captureProgramOutput()

    await generateSeoFiles(root)

    expect(output.stdout()).toBe(writtenMessage(ENVIRONMENT.NAME.PRODUCTION))
    expect(clientText({ path: ROUTES.ROBOTS_TXT, root })).toBe(ROBOTS_TXT.PRODUCTION)
    expect(clientText({ path: STATIC_HEADERS_FILE, root })).toBe(staticHeadersFile(STATIC_HEADERS))
    expect(clientText({ path: ROUTES.WELL_KNOWN.SECURITY_TXT, root })).toBe(securityTxt())
    expect(clientText({ path: ROUTES.SITEMAPS.PAGES, root })).toContain(
      `<loc>${APP_URL}${ROUTES.BLOG.INDEX}</loc>\n    <lastmod>${COMMITTED_ON}</lastmod>`,
    )
    expect(clientText({ path: ROUTES.SITEMAPS.PAGES, root })).not.toContain(THANKS_PATH)
    expect(
      I18N.SUPPORTED_LOCALES.map((locale) => FEED_LINK.exec(clientText({ path: blogFeedPath(locale), root }))?.groups?.["url"]),
    ).toStrictEqual(LISTED_PAGES.map(({ pathname }) => `${APP_URL}${pathname}`))
    expect(clientText({ path: ROUTES.LLMS_TXT, root })).toMatch(/^# SaaSy Land\n\n## Docs as Markdown\n/u)
    expect([...ICON_PATHS, ...SOCIAL_IMAGE_PATHS].filter((path) => !existsSync(join(root, BUILD.CLIENT_DIRECTORY, path)))).toStrictEqual([])

    const pageCard = readFileSync(join(root, BUILD.CLIENT_DIRECTORY, socialImagePath(THANKS_PATH)))

    expect(pageCard.subarray(0, PNG_SIGNATURE.length)).toStrictEqual(PNG_SIGNATURE)
  })

  it("writes a robots.txt that disallows every page outside production", async () => {
    const root = createSite({ environment: ENVIRONMENT.NAME.PREVIEW })
    const output = captureProgramOutput()

    await generateSeoFiles(root)

    expect(output.stdout()).toBe(writtenMessage(ENVIRONMENT.NAME.PREVIEW))
    expect(clientText({ path: ROUTES.ROBOTS_TXT, root })).toBe(ROBOTS_TXT.NON_PRODUCTION)
  })

  it("refuses a listed page whose search result would have no description", async () => {
    const root = createSite({
      environment: ENVIRONMENT.NAME.PRODUCTION,
      files: {
        [pageFile(ROUTES.BLOG.INDEX)]: blogIndexPage({ described: false, locale: I18N.DEFAULT_LOCALE, pathname: ROUTES.BLOG.INDEX }),
      },
    })

    await expect(generateSeoFiles(root)).rejects.toThrow(
      `Search results would cut, shorten or repeat the title or description of these pages, or show a localized page with the English one:\n${APP_URL}${ROUTES.BLOG.INDEX} has no search description`,
    )
    expect(existsSync(join(root, BUILD.CLIENT_DIRECTORY, ROUTES.ROBOTS_TXT))).toBe(false)
  })

  it("refuses a social image on another origin", async () => {
    const root = createSite({
      environment: ENVIRONMENT.NAME.PRODUCTION,
      files: { [pageFile(THANKS_PATH)]: thanksPage({ image: FOREIGN_IMAGE, pathname: THANKS_PATH }) },
    })

    await expect(generateSeoFiles(root)).rejects.toThrow(`Social image ${FOREIGN_IMAGE} is not on ${APP_URL}.`)
  })

  it("refuses two pages that name one social image", async () => {
    const root = createSite({
      environment: ENVIRONMENT.NAME.PRODUCTION,
      files: { [pageFile(THANKS_AGAIN_PATH)]: thanksPage({ image: THANKS_IMAGE, pathname: THANKS_AGAIN_PATH }) },
    })

    await expect(generateSeoFiles(root)).rejects.toThrow(`Two prerendered pages name the social image ${socialImagePath(THANKS_PATH)}.`)
    expect(existsSync(join(root, BUILD.CLIENT_DIRECTORY, SEO.SOCIAL_IMAGE.SITE_PATH))).toBe(false)
  })
})
