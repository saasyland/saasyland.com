import type { AbstractIntlMessages } from "use-intl"
import { describe, expect, it } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { PROGRAMS } from "~/src/modules/_core/constants/programs"
import { TRANSLATIONS } from "~/src/modules/_core/constants/translations"

import { checkI18n, isUsedKey, missingKeys, recordContractNames, renderedMessageKeys } from "~/src/lib/checks/check-i18n"
import { codeUnitOrder } from "~/src/lib/collections/sort-order"
import { createContentDirectory } from "~/src/lib/testing/lib/content-directory"
import { present } from "~/src/lib/testing/lib/present"
import { captureProgramOutput } from "~/src/lib/testing/lib/program-output"
import { analyzeTranslations } from "~/src/lib/translations/translation-usage"

const usageOf = ({
  contract = [],
  sources,
}: {
  readonly contract?: readonly (number | object)[]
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
const PAGE = "src/presentation/components/custom/page/content-page.tsx"
const SECTION = "src/presentation/components/custom/landing-page/sections/offer-section.tsx"

const CONTENT_PAGE = `export const ContentPage = ({ lead, title }: { lead: string; title: string }) => (
  <section>
    <h1 className="text-headline-peak">{title}</h1>
    <p className="text-lead">{lead}</p>
  </section>
)`

describe(isUsedKey, () => {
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

  it.each(["cachedTranslator", "loadTranslator"])(
    "resolves the namespace of %s through constants, imports and re-exports",
    (translator) => {
      const usage = usageOf({
        sources: {
          "src/names.ts": 'export { STEPS_NAMESPACE } from "./namespace"',
          "src/namespace.ts": 'export const STEPS_NAMESPACE = "emails.steps"',
          "src/send.ts": `import { ${translator} } from "~/src/integrations/use-intl/i18n.messages"
import { STEPS_NAMESPACE } from "~/src/names"
export const send = async (done: boolean) => {
  const t = await ${translator}({ namespace: STEPS_NAMESPACE })
  const key = \`status.${PLACEHOLDER}{done ? "done" : "open"}\`
  return t(key)
}`,
        },
      })

      expect(isUsedKey({ key: "emails.steps.status.done", usage })).toBe(true)
      expect(isUsedKey({ key: "emails.steps.status.open", usage })).toBe(true)
      expect(isUsedKey({ key: "emails.steps.status.closed", usage })).toBe(false)
    },
  )

  it("takes the namespace of a message file that a module imports for its translator", () => {
    const usage = usageOf({
      sources: {
        "src/card.ts": `import { createTranslator } from "use-intl"
import messages from "~/messages/en-US/social.card.json"
export const cardTitle = () => createTranslator({ locale: "en-US", messages })("title")`,
      },
    })

    expect(isUsedKey({ key: "social.card.title", usage })).toBe(true)
    expect(isUsedKey({ key: "social.card.subtitle", usage })).toBe(false)
  })

  it("exempts the catalogues and every page's metadata", () => {
    const usage = usageOf({ sources: {} })

    expect(isUsedKey({ key: "countries.PL", usage })).toBe(true)
    expect(isUsedKey({ key: "pages.blog.metadata.title", usage })).toBe(true)
    expect(isUsedKey({ key: "pages.blog.title", usage })).toBe(false)
  })
})

describe("isUsedKey for a namespace or a key that reaches the translator as a value", () => {
  it("proves a key without a static namespace only from a namespace the calling file names", () => {
    const usage = usageOf({
      sources: {
        "src/errors.ts": 'export const ERROR_CODES = { NOT_FOUND: "NOT_FOUND" } as const',
        "src/routes.ts": 'export const NAMESPACES = ["pages.blog"] as const\nexport const ROWS = ["headStart"] as const',
        "src/use-error-message.ts": `${USE_TRANSLATIONS}
import { ERROR_CODES } from "~/src/errors"
const NAMESPACES = new Map(Object.keys(ERROR_CODES).map((code) => [code, "errors.codes"]))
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
})

describe(missingKeys, () => {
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

    expect(missingKeys({ messages: { pages: { title: "Title" } }, usage })).toStrictEqual(["  src/page.tsx:6: pages.missing"])
  })

  it("lists a key whose path runs through a missing group or past a message", () => {
    const usage = usageOf({
      sources: {
        "src/page.tsx": `${USE_TRANSLATIONS}
export const Page = () => {
  const t = useTranslations("pages")
  return [t("gone.title"), t("title.short")]
}`,
      },
    })

    expect(missingKeys({ messages: { pages: { title: "Title" } }, usage })).toStrictEqual([
      "  src/page.tsx:4: pages.gone.title",
      "  src/page.tsx:4: pages.title.short",
    ])
  })
})

describe(renderedMessageKeys, () => {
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
import { ContentPage } from "~/src/presentation/components/custom/page/content-page"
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
import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"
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

    expect(roles.toSorted(codeUnitOrder)).toStrictEqual([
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
import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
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

    expect(roles.toSorted(codeUnitOrder)).toStrictEqual([
      `${TRANSLATIONS.PAGE_KIND.MARKETING} label pages.courses.unlock`,
      `${TRANSLATIONS.PAGE_KIND.REFERENCE} heading pages.courses.locked`,
    ])
  })
})

const PAGE_SOURCE = "src/routes/page.tsx"
const pageComponent = (keys: readonly string[]): string => `${USE_TRANSLATIONS}
export const Page = () => {
  const t = useTranslations("common")
  return [${keys.map((key) => `t("${key}")`).join(", ")}]
}`
const DOCS = { title: "Docs" }

const i18nRepository = ({
  keys = ["title"],
  messages = () => ({ common: DOCS }),
}: {
  keys?: readonly string[]
  messages?: (locale: string) => Readonly<Record<string, AbstractIntlMessages>>
}): string =>
  createContentDirectory({
    ...Object.fromEntries(
      I18N.SUPPORTED_LOCALES.flatMap((locale) =>
        Object.entries(messages(locale)).map(([namespace, tree]) => [`messages/${locale}/${namespace}.json`, tree]),
      ),
    ),
    [PAGE_SOURCE]: pageComponent(keys),
    "remotion/src/video.tsx": "export const Video = () => null\n",
    "src/__test__/page.test.ts": 'export const read = (t: (key: string) => string) => t("common.testOnly")\n',
    "src/notes.md": "Not source\n",
    "src/types.d.ts": "declare const hidden: string\n",
  })

const PARITY_PASSED = `✅ Translation keys are in sync across ${I18N.SUPPORTED_LOCALES.join(", ")}.\n`
const STATIC_KEYS_PASSED = "✅ Every static translation key resolves in the namespace of its translator.\n"
const UNUSED_KEYS_PASSED = "✅ Every translation key is rendered by the application.\n"

describe(checkI18n, () => {
  it("prints each check it passed and leaves the exit code alone", () => {
    const output = captureProgramOutput()

    checkI18n(i18nRepository({}))

    expect(output.stdout()).toBe(
      `${PARITY_PASSED}${STATIC_KEYS_PASSED}${UNUSED_KEYS_PASSED}✅ Every heading of a marketing page ends a sentence, and no title, label, link, button or reference heading does.\n`,
    )
    expect(output.stderr()).toBe("")
    expect(output.exitCode()).toBeUndefined()
  })

  it("names the keys a locale lacks or adds and stops before the source checks", () => {
    const output = captureProgramOutput()

    const messages: Readonly<Record<string, AbstractIntlMessages>> = {
      ...Object.fromEntries(I18N.SUPPORTED_LOCALES.map((locale) => [locale, DOCS])),
      [I18N.SUPPORTED_LOCALE.DE_DE]: { extra: "Extra" },
    }

    checkI18n(i18nRepository({ messages: (locale) => ({ common: present(messages[locale]) }) }))

    expect(output.stderr()).toBe(
      '\n❌ Translation locale parity check failed.\n\nLocale "de-DE" is out of sync with "en-US":\n  missing: common.title\n  extra: common.extra\n\nUpdate messages/{locale}/*.json so every locale matches en-US keys exactly.\n\n',
    )
    expect(output.stdout()).toBe("")
    expect(output.exitCode()).toBe(PROGRAMS.EXIT_CODE.FAILURE)
  })

  it("names a key that no message resolves and stops before the unused keys", () => {
    const output = captureProgramOutput()

    checkI18n(i18nRepository({ keys: ["title", "absent"] }))

    expect(output.stderr()).toBe(
      `\n❌ Translation keys do not resolve in the namespace of their translator.\n\n  ${PAGE_SOURCE}:4: common.absent\n\nAdd the key to messages/en-US/*.json, or read it with a translator of the namespace that holds it.\n\n`,
    )
    expect(output.stdout()).toBe(PARITY_PASSED)
    expect(output.exitCode()).toBe(PROGRAMS.EXIT_CODE.FAILURE)
  })

  it("names in order the keys that no application source renders, whatever a test reads", () => {
    const output = captureProgramOutput()

    checkI18n(i18nRepository({ messages: () => ({ common: { ...DOCS, spare: "Spare", testOnly: "Test" } }) }))

    expect(output.stderr()).toBe(
      "\n❌ Translation keys that no source file renders.\n\n  common.spare\n  common.testOnly\n\nDelete them from messages/{locale}/*.json in every locale, or render them.\n\n",
    )
    expect(output.stdout()).toBe(`${PARITY_PASSED}${STATIC_KEYS_PASSED}`)
    expect(output.exitCode()).toBe(PROGRAMS.EXIT_CODE.FAILURE)
  })

  it("names a page title that ends a sentence", () => {
    const output = captureProgramOutput()

    checkI18n(i18nRepository({ messages: () => ({ common: DOCS, pages: { docs: { metadata: { title: "Docs." } } } }) }))

    expect(output.stderr()).toMatch(
      /^\n❌ Headings and labels that break the punctuation rule\.\n\n {2}en-US\/pages\.docs\.metadata\.title \(page title\): ends with /u,
    )
    expect(output.stderr()).toMatch(/\n\nSee https:\/\/saasyland\.com\/docs\/conventions\/translations#headings for the rule\.\n\n$/u)
    expect(output.stdout()).toBe(`${PARITY_PASSED}${STATIC_KEYS_PASSED}${UNUSED_KEYS_PASSED}`)
    expect(output.exitCode()).toBe(PROGRAMS.EXIT_CODE.FAILURE)
  })
})
