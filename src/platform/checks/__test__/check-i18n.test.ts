import { describe, expect, it } from "vite-plus/test"

import { isUsedKey, missingKeys, recordContractNames, renderedMessageKeys } from "~/src/platform/checks/check-i18n"
import { PAGE_KIND } from "~/src/platform/translations/rendered-headings"
import { analyzeTranslations } from "~/src/platform/translations/translation-usage"

import { codeUnitOrder } from "~/src/lib/sort-order"

const usageOf = ({
  contract = [],
  sources,
}: {
  readonly contract?: readonly unknown[]
  readonly sources: Readonly<Record<string, string>>
}) => {
  const usage = analyzeTranslations({ files: Object.keys(sources), read: (file) => sources[file] ?? "" })

  recordContractNames({ modules: contract, usage })

  return usage
}

const PLACEHOLDER = "$"

const USE_TRANSLATIONS = 'import { useTranslations } from "use-intl/react"'

const rolesOf = ({ keys, sources }: { readonly keys: readonly string[]; readonly sources: Readonly<Record<string, string>> }) =>
  renderedMessageKeys({ keys, usage: usageOf({ sources }) }).map(({ key, kind, role }) => `${kind} ${role} ${key}`)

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

describe("isUsedKey", () => {
  it("counts the key a call spells, and the keys below it only for t.raw", () => {
    const usage = usageOf({
      sources: {
        "src/license.tsx": `${USE_TRANSLATIONS}
export const License = () => {
  const t = useTranslations("pages.license")
  return [t("copy"), t.raw("steps")]
}`,
      },
    })

    expect(isUsedKey({ key: "pages.license.copy", usage })).toBe(true)
    expect(isUsedKey({ key: "pages.license.copy.short", usage })).toBe(false)
    expect(isUsedKey({ key: "pages.license.steps.first", usage })).toBe(true)
    expect(isUsedKey({ key: "pages.license.copyKey", usage })).toBe(false)
  })

  it("fills a template's placeholders with declared names and counts only the keys it spells", () => {
    const usage = usageOf({
      sources: {
        "src/other.tsx": 'export const Other = () => {\n  const label = "legacy"\n  return label\n}',
        "src/pricing.tsx": `${USE_TRANSLATIONS}
import type { Tier } from "~/src/tiers"
export const TierName = ({ tier }: { tier: Tier }) => {
  const tTier = useTranslations("pricing")
  return tTier(\`tiers.${PLACEHOLDER}{tier}.name\`)
}`,
        "src/tiers.ts": 'export const TIERS = { CORE: "core", PRO: "pro" } as const\nexport type Tier = (typeof TIERS)[keyof typeof TIERS]',
      },
    })

    expect(isUsedKey({ key: "pricing.tiers.core.name", usage })).toBe(true)
    expect(isUsedKey({ key: "pricing.tiers.pro.name", usage })).toBe(true)
    expect(isUsedKey({ key: "pricing.tiers.core.name.short", usage })).toBe(false)
    expect(isUsedKey({ key: "pricing.tiers.legacy.name", usage })).toBe(false)
  })

  it("resolves keys and namespaces through constants, imports, re-exports and Promise.all", () => {
    const usage = usageOf({
      sources: {
        "src/load.ts": "export const loadNamespace = (options: unknown) => options",
        "src/names.ts": 'export { STEPS_NAMESPACE } from "./namespace"',
        "src/namespace.ts": 'export const STEPS_NAMESPACE = "emails.steps"',
        "src/send.ts": `import { createTranslator } from "use-intl"
import { loadNamespace } from "~/src/load"
import { STEPS_NAMESPACE } from "~/src/names"
export const send = async (done: boolean) => {
  const [messages] = await Promise.all([loadNamespace({ namespace: STEPS_NAMESPACE })])
  const key = \`status.${PLACEHOLDER}{done ? "done" : "open"}\`
  return createTranslator({ messages })(key)
}`,
      },
    })

    expect(isUsedKey({ key: "emails.steps.status.done", usage })).toBe(true)
    expect(isUsedKey({ key: "emails.steps.status.open", usage })).toBe(true)
    expect(isUsedKey({ key: "emails.steps.status.closed", usage })).toBe(false)
  })

  it("proves a key without a static namespace only from a namespace the calling file names", () => {
    const usage = usageOf({
      sources: {
        "src/errors.ts": 'export const ERROR_CODES = { NOT_FOUND: "NOT_FOUND" } as const',
        "src/routes.ts": 'export const NAMESPACES = ["pages.blog"] as const\nexport const ROWS = ["headStart"] as const',
        "src/use-error-message.ts": `${USE_TRANSLATIONS}
import { ERROR_CODES } from "~/src/errors"
const NAMESPACES = new Map(Object.values(ERROR_CODES).map((code) => [code, "errors.codes"]))
export const useErrorMessage = () => {
  const t = useTranslations()
  return (message: string) => t(\`${PLACEHOLDER}{NAMESPACES.get(message)}.${PLACEHOLDER}{message}\`)
}`,
      },
    })

    expect(isUsedKey({ key: "errors.codes.NOT_FOUND", usage })).toBe(true)
    expect(isUsedKey({ key: "pages.blog.headStart", usage })).toBe(false)
  })

  it("takes the namespaces a component receives as JSX attributes and the messages of Zod issues", () => {
    const usage = usageOf({
      sources: {
        "src/field-error.tsx": `${USE_TRANSLATIONS}
export const FieldError = ({ message, namespace }: { message: string; namespace: string }) => {
  const t = useTranslations()
  const key = \`${PLACEHOLDER}{namespace}.${PLACEHOLDER}{message}\`
  return t.has(key) && t(key)
}`,
        "src/form.tsx": `import * as zod from "zod"
import { FieldError } from "~/src/field-error"
const schema = zod.email({ message: "emailInvalid" }).superRefine((value, context) => {
  context.addIssue({ code: "custom", message: "emailTaken" })
})
export const Form = ({ error }: { error: string }) => <FieldError message={error} namespace="auth.validations" />`,
      },
    })

    expect(isUsedKey({ key: "auth.validations.emailInvalid", usage })).toBe(true)
    expect(isUsedKey({ key: "auth.validations.emailTaken", usage })).toBe(true)
    expect(isUsedKey({ key: "auth.validations.passwordShort", usage })).toBe(false)
  })

  it("counts a key in a variable when one declared name spells it whole, never a word of an unrelated list", () => {
    const usage = usageOf({
      sources: {
        "src/glossary.ts": 'export const GLOSSARY = [{ term: "landing" }, { term: "pages" }] as const',
        "src/navigation.ts": 'export const MENU = [{ label: "navigation.users" }] as const',
        "src/sidebar.tsx": `${USE_TRANSLATIONS}
import { useMemo } from "react"
import { MENU } from "~/src/navigation"
export const Sidebar = () => {
  const t = useTranslations()
  return useMemo(() => MENU.map((item) => t(item.label)), [t])
}`,
      },
    })

    expect(isUsedKey({ key: "navigation.users", usage })).toBe(true)
    expect(isUsedKey({ key: "pages.landing.title", usage })).toBe(false)
  })

  it("reads the names that the CLI contract declares", () => {
    const usage = usageOf({
      contract: [{ PLATFORM: { MAC: "darwin" } }, 0],
      sources: {
        "src/machine.tsx": `${USE_TRANSLATIONS}
export const Platform = ({ machine }: { machine: { platform: string } }) => {
  const t = useTranslations("platforms")
  return t(\`${PLACEHOLDER}{machine.platform}\`)
}`,
      },
    })

    expect(isUsedKey({ key: "platforms.darwin", usage })).toBe(true)
    expect(isUsedKey({ key: "platforms.beos", usage })).toBe(false)
  })

  it("exempts the catalogues and every page's metadata", () => {
    const usage = usageOf({ sources: {} })

    expect(isUsedKey({ key: "countries.PL", usage })).toBe(true)
    expect(isUsedKey({ key: "pages.blog.metadata.title", usage })).toBe(true)
    expect(isUsedKey({ key: "pages.blog.title", usage })).toBe(false)
  })
})

describe("missingKeys", () => {
  it("lists a static key that does not resolve in its translator's namespace, but not a key it only checks", () => {
    const usage = usageOf({
      sources: {
        "src/page.tsx": `${USE_TRANSLATIONS}
import { createTranslator } from "use-intl"
export const Page = () => {
  const t = useTranslations("pages")
  const text = createTranslator({ locale: "en-US", messages: { text: "Text" } })("text")
  return t.has("absent") && [t("title"), t("missing"), text]
}`,
      },
    })

    expect(missingKeys({ messages: { pages: { title: "Title" } }, usage })).toEqual(["  src/page.tsx:6: pages.missing"])
  })
})

describe("renderedMessageKeys", () => {
  it("follows a message through a component's props, a variable and a conditional to the element that renders it", () => {
    const roles = rolesOf({
      keys: [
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
      sources: {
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
    })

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
    const roles = rolesOf({
      keys: ["pages.admin.title", "pages.courses.locked", "pages.courses.unlock"],
      sources: {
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
    })

    expect(roles.toSorted(codeUnitOrder)).toEqual([
      `${PAGE_KIND.MARKETING} label pages.courses.unlock`,
      `${PAGE_KIND.REFERENCE} heading pages.courses.locked`,
    ])
  })
})
