import { describe, expect, it } from "vite-plus/test"

import { PAGE_KIND, RENDER_ROLE, headingPunctuationProblems, roleOf } from "~/src/platform/translations/rendered-headings"
import { analyzeTranslations } from "~/src/platform/translations/translation-usage"

import { codeUnitOrder } from "~/src/lib/sort-order"

import { renderedMessageKeys } from "~/scripts/check-i18n"

const USE_TRANSLATIONS = 'import { useTranslations } from "use-intl/react"'

const PLACEHOLDER = "$"

const rolesOf = (sources: Readonly<Record<string, string>>, keys: readonly string[]) => {
  const usage = analyzeTranslations(Object.keys(sources), (file) => sources[file] ?? "")

  return renderedMessageKeys(usage, keys).map(({ key, kind, role }) => `${kind} ${role} ${key}`)
}

const LANDING = "src/routes/_site._marketing.index.tsx"
const BLOG = "src/routes/_site._marketing.blog.index.tsx"
const PAGE = "src/presentation/components/custom/content-page.tsx"
const SECTION = "src/presentation/components/custom/landing-page/sections/offer-section.tsx"

const CONTENT_PAGE = `export const ContentPage = ({ lead, title }: { lead: string; title: string }) => (
  <section>
    <h1 className="text-headline-peak">{title}</h1>
    <p className="text-lead">{lead}</p>
  </section>
)`

describe("roleOf", () => {
  it("takes the nearest heading or label and counts a link or button only when neither is around it", () => {
    expect(
      roleOf([
        { classes: [], name: "Link" },
        { classes: ["text-title"], name: "h3" },
      ]),
    ).toBe(RENDER_ROLE.HEADING)
    expect(roleOf([{ classes: ["text-label", "uppercase"], name: "h3" }])).toBe(RENDER_ROLE.LABEL)
    expect(roleOf([{ classes: ["text-headline-support"], name: "dd" }])).toBe(RENDER_ROLE.TEXT)
    expect(roleOf([{ classes: ["text-display-gate"], name: "p" }])).toBe(RENDER_ROLE.HEADING)
    expect(
      roleOf([
        { classes: [], name: "span" },
        { classes: [], name: "button" },
      ]),
    ).toBe(RENDER_ROLE.LABEL)
    expect(roleOf([{ classes: ["text-body"], name: "p" }])).toBe(RENDER_ROLE.TEXT)
  })
})

describe("renderedMessageKeys", () => {
  it("follows a message through a component's props, a variable and a conditional to the element that renders it", () => {
    const roles = rolesOf(
      {
        [LANDING]: `${USE_TRANSLATIONS}
import { ContentPage } from "~/src/presentation/components/custom/content-page"
import { OfferSection } from "~/src/presentation/components/custom/landing-page/sections/offer-section"
const LandingPage = () => {
  const t = useTranslations("pages.landing")
  const title = t("title")
  return (
    <ContentPage lead={t("lead")} title={title}>
      <OfferSection />
    </ContentPage>
  )
}`,
        [PAGE]: CONTENT_PAGE,
        [SECTION]: `${USE_TRANSLATIONS}
import { cn } from "~/src/lib/cn"
const OPTIONS = ["free", "paid"] as const
const TITLE = "text-title"
export const OfferSection = ({ open }: { open: boolean }) => {
  const t = useTranslations("pages.landing.offer")
  return (
    <section aria-label={t("aria")}>
      <p className={cn("text-label uppercase", { "text-ring": open })}>{t("eyebrow")}</p>
      {OPTIONS.map((id) => (
        <dl key={id}>
          <dt className={TITLE}>{t(\`options.${PLACEHOLDER}{id}.title\`)}</dt>
          <dd className="text-headline-support">{t(\`options.${PLACEHOLDER}{id}.price\`)}</dd>
        </dl>
      ))}
      <h3>{open ? t("open") : t("closed")}</h3>
      <a href="#pricing">{t("cta")}</a>
    </section>
  )
}`,
      },
      [
        "pages.landing.aria",
        "pages.landing.closed",
        "pages.landing.cta",
        "pages.landing.lead",
        "pages.landing.metadata.title",
        "pages.landing.offer.aria",
        "pages.landing.offer.closed",
        "pages.landing.offer.cta",
        "pages.landing.offer.eyebrow",
        "pages.landing.offer.open",
        "pages.landing.offer.options.free.price",
        "pages.landing.offer.options.free.title",
        "pages.landing.offer.options.paid.title",
        "pages.landing.title",
      ],
    )

    expect(roles.toSorted(codeUnitOrder)).toEqual([
      "marketing heading pages.landing.offer.closed",
      "marketing heading pages.landing.offer.open",
      "marketing heading pages.landing.offer.options.free.title",
      "marketing heading pages.landing.offer.options.paid.title",
      "marketing heading pages.landing.title",
      "marketing label pages.landing.offer.cta",
      "marketing label pages.landing.offer.eyebrow",
    ])
  })

  it("follows children into the component that wraps them and scopes each component by the routes that render it", () => {
    const shared = "src/presentation/components/custom/courses/locked-lesson.tsx"
    const roles = rolesOf(
      {
        [BLOG]: `import { LockedLesson } from "~/src/presentation/components/custom/courses/locked-lesson"
const BlogPage = () => <LockedLesson />`,
        [LANDING]: `import { UnlockLink } from "~/src/presentation/components/custom/courses/locked-lesson"
const LandingPage = () => <UnlockLink />`,
        [shared]: `${USE_TRANSLATIONS}
import { Link } from "@tanstack/react-router"
const Panel = ({ children }: { children: string }) => <h2 className="text-title">{children}</h2>
export const UnlockLink = () => {
  const t = useTranslations("pages.courses")
  return <Link to="/">{t("unlock")}</Link>
}
export const LockedLesson = () => {
  const t = useTranslations("pages.courses")
  return <Panel>{t("locked")}</Panel>
}`,
        "src/routes/admin.index.tsx": `${USE_TRANSLATIONS}
const AdminPage = () => {
  const t = useTranslations("pages.admin")
  return <h1>{t("title")}</h1>
}`,
      },
      ["pages.admin.title", "pages.courses.locked", "pages.courses.unlock"],
    )

    expect(roles.toSorted(codeUnitOrder)).toEqual([
      `${PAGE_KIND.MARKETING} label pages.courses.unlock`,
      `${PAGE_KIND.REFERENCE} heading pages.courses.locked`,
    ])
  })
})

describe("headingPunctuationProblems", () => {
  const where = "src/page.tsx:1"
  const messages = new Map([
    [
      "en-US",
      {
        blog: { title: "Notes from the build." },
        landing: { cta: "Start building.", metadata: { title: "SaaSy Land." }, tier: { name: "Core" }, title: "Buy it once" },
      },
    ],
    [
      "ja-JP",
      {
        blog: { title: "ビルドに関するメモ" },
        landing: { cta: "始める", metadata: { title: "SaaSy Land" }, tier: { name: "Core" }, title: "買うのは一度だけ" },
      },
    ],
  ] as const)

  it("reads a key that a locale lacks, that names a group or that goes below a message as an empty message, which lacks the ending", () => {
    expect(
      headingPunctuationProblems({
        keys: [],
        messages,
        rendered: [
          { key: "landing.missing", kind: PAGE_KIND.MARKETING, role: RENDER_ROLE.HEADING, where },
          { key: "landing.tier", kind: PAGE_KIND.MARKETING, role: RENDER_ROLE.HEADING, where },
          { key: "landing.title.short", kind: PAGE_KIND.MARKETING, role: RENDER_ROLE.HEADING, where },
        ],
      }),
    ).toEqual(
      ["en-US", "ja-JP"].flatMap((locale) =>
        ["landing.missing", "landing.tier", "landing.title.short"].map(
          (key) =>
            `  ${locale}/${key} (${where}): is a heading of a marketing page, so it ends with ${locale === "ja-JP" ? "“。”, “？”, “！”" : "“.”, “?”, “!”"} in ${locale}`,
        ),
      ),
    )
  })

  it("asks a marketing heading for a sentence ending and every other title, label or reference heading for none", () => {
    expect(
      headingPunctuationProblems({
        keys: ["blog.title", "landing.cta", "landing.metadata.title", "landing.tier.name", "landing.title"],
        messages,
        rendered: [
          { key: "landing.title", kind: PAGE_KIND.MARKETING, role: RENDER_ROLE.HEADING, where },
          { key: "landing.tier.name", kind: PAGE_KIND.MARKETING, role: RENDER_ROLE.HEADING, where },
          { key: "landing.cta", kind: PAGE_KIND.MARKETING, role: RENDER_ROLE.LABEL, where },
          { key: "blog.title", kind: PAGE_KIND.REFERENCE, role: RENDER_ROLE.HEADING, where },
        ],
      }),
    ).toEqual([
      `  en-US/landing.title (${where}): is a heading of a marketing page, so it ends with “.”, “?”, “!” in en-US`,
      `  en-US/landing.cta (${where}): ends with “.”, “!”, which a title, label, link, button or reference heading never does in en-US`,
      `  en-US/blog.title (${where}): ends with “.”, “!”, which a title, label, link, button or reference heading never does in en-US`,
      "  en-US/landing.metadata.title (page title): ends with “.”, “!”, which a title, label, link, button or reference heading never does in en-US",
      `  ja-JP/landing.title (${where}): is a heading of a marketing page, so it ends with “。”, “？”, “！” in ja-JP`,
    ])
  })
})
