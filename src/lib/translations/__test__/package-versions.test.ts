import { describe, expect, it } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { TRANSLATIONS } from "~/src/modules/_core/constants/translations"

import { codeUnitOrder } from "~/src/lib/collections/sort-order"
import { packageVersionProblems } from "~/src/lib/translations/package-versions"

const NO_BREAK_SPACE = " "

const problem = ({ context, version }: { readonly context: string; readonly version: string }): string =>
  `writes ${version} in “${context}” without its package right before it: an exact version follows the package's name in a code span, with at most one of “to”, “from”, “at” between them`

describe("the words between a package and its version", () => {
  it("names the words that may stand between a package and its version for every supported locale", () => {
    expect(Object.keys(TRANSLATIONS.VERSION_CONNECTORS).toSorted(codeUnitOrder)).toStrictEqual(
      [...I18N.SUPPORTED_LOCALES].toSorted(codeUnitOrder),
    )
  })
})

describe(packageVersionProblems, () => {
  it.each(I18N.SUPPORTED_LOCALES.flatMap((locale) => TRANSLATIONS.VERSION_CONNECTORS[locale].map((connector) => ({ connector, locale }))))(
    "passes a version after its package and “$connector” in $locale",
    ({ connector, locale }) => {
      expect(packageVersionProblems({ locale, text: `- \`resend\` ${connector} 6.44.0, \`use-intl\` 4.16.2.` })).toStrictEqual([])
    },
  )

  it.each([
    "- Changed: `@tanstack/react-router` 1.171.0 and `fumadocs-core` 16.20.4.",
    `- Changed: \`@playwright/test\`${NO_BREAK_SPACE}1.66.0 and \`actions/setup-node\` v6.`,
    "- Changed: the CLI release notes cover `saasyland` 0.1.0-beta.7.",
    "- Changed: [`resend`](/docs/integrations/resend) 6.44.0 sends the email.",
    "- Changed: `patches/react-aria@3.53.1.patch` and `bun add vite@8.4.2000` stay in code.",
    "- Changed: Node 24, React 19.3, WCAG 2.2 and Next.js 16.5 name a generation, not an installed release.",
    "- Changed: see [the release](https://github.com/voidzero-dev/vite-plus/releases/tag/v1.10.0) and 127.0.0.1:3027.",
    "- Changed: the core reports 1.2.3.4 as a four-part number.",
    "- Changed: `minimatch` ^11.0.1 under `typescript-estree`, and `zod` ~4.6.7.",
  ])("passes %j", (text) => {
    expect(packageVersionProblems({ locale: I18N.SUPPORTED_LOCALE.EN_US, text })).toStrictEqual([])
  })

  it.each([I18N.SUPPORTED_LOCALE.DE_DE, I18N.SUPPORTED_LOCALE.ES_ES, I18N.SUPPORTED_LOCALE.IT_IT, I18N.SUPPORTED_LOCALE.PT_BR] as const)(
    "passes a number grouped with dots in %s, which writes numbers that way",
    (locale) => {
      expect(packageVersionProblems({ locale, text: "- 99.343.684 Downloads, bis zu 1.000.000 MAU." })).toStrictEqual([])
    },
  )

  it("fails a version in a locale that groups digits with dots, and a dot-grouped number where no locale does", () => {
    expect(packageVersionProblems({ locale: I18N.SUPPORTED_LOCALE.DE_DE, text: "- Geändert: TanStack Start 1.169.7." })).toStrictEqual([
      "writes 1.169.7 in “- Geändert: TanStack Start 1.169.7” without its package right before it: an exact version follows the package's name in a code span, with at most one of “auf”, “von” between them",
    ])
    expect(packageVersionProblems({ locale: I18N.SUPPORTED_LOCALE.EN_US, text: "- Up to 1.000.000 users." })).toStrictEqual([
      problem({ context: "- Up to 1.000.000", version: "1.000.000" }),
    ])
  })

  it("fails a version after a product name, as entries named Playwright and Fumadocs did", () => {
    expect(
      packageVersionProblems({
        locale: I18N.SUPPORTED_LOCALE.EN_US,
        text: "- Changed: Fumadocs moved to 16.20.4 and Playwright to 1.66.0.",
      }),
    ).toStrictEqual([
      problem({ context: "- Changed: Fumadocs moved to 16.20.4", version: "16.20.4" }),
      problem({ context: "to 16.20.4 and Playwright to 1.66.0", version: "1.66.0" }),
    ])
  })

  it.each([
    { context: "- Changed: `resend` moved to 6.44.0", text: "- Changed: `resend` moved to 6.44.0.", version: "6.44.0" },
    { context: "- Changed: `resend` auf 6.44.0", text: "- Changed: `resend` auf 6.44.0.", version: "6.44.0" },
    { context: "- Changed: the CLI 0.1.0", text: "- Changed: the CLI 0.1.0-beta.7.", version: "0.1.0" },
    { context: "- Changed: `vite-plus` and v1.10.0", text: "- Changed: `vite-plus` and v1.10.0.", version: "v1.10.0" },
    { context: "- Changed: [1.66.0", text: "- Changed: [1.66.0](/docs/project/changelog).", version: "1.66.0" },
  ])("fails $version when more than a connector of the locale stands after the package: $text", ({ context, text, version }) => {
    expect(packageVersionProblems({ locale: I18N.SUPPORTED_LOCALE.EN_US, text })).toStrictEqual([problem({ context, version })])
  })
})
