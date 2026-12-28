import { describe, expect, it } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { CHECKS } from "~/src/modules/_core/constants/checks"
import { PROGRAMS } from "~/src/modules/_core/constants/programs"

import { checkMessageFormats, messageFormatProblems, messageProblems } from "~/src/lib/checks/check-message-formats"
import { createContentDirectory } from "~/src/lib/testing/lib/content-directory"
import { captureProgramOutput } from "~/src/lib/testing/lib/program-output"

const NO_BREAK_SPACE = "\u00A0"
const TRANSLATIONS_CHECK = "Every string lives in messages/en-US, checked by bun run check:i18n"
const INTEGRATION_SOURCE = "src/integrations/use-intl, loaded on demand"

describe(messageFormatProblems, () => {
  it("finds no problem in any message of any locale", () => {
    expect(messageFormatProblems()).toStrictEqual([])
  })

  it.each([
    {
      changed: ["messages/en-US"],
      locale: I18N.SUPPORTED_LOCALE.DE_DE,
      original: TRANSLATIONS_CHECK,
      value: "Jeder Text liegt in nachrichten/en-US, geprüft durch bun run check:i18n",
    },
    {
      changed: ["messages/en-US", "bun run check:i18n"],
      locale: I18N.SUPPORTED_LOCALE.IT_IT,
      original: TRANSLATIONS_CHECK,
      value: "Ogni testo si trova in messaggi/en-US, verificato da bun run controllo:i18n",
    },
    {
      changed: ["bun run check:i18n"],
      locale: I18N.SUPPORTED_LOCALE.JA_JP,
      original: TRANSLATIONS_CHECK,
      value: "すべての文字列はmessages/en-USにあり、bun run チェックで検証されます",
    },
    {
      changed: ["src/integrations/use-intl"],
      locale: I18N.SUPPORTED_LOCALE.FR_FR,
      original: INTEGRATION_SOURCE,
      value: "src/intégrations/use-intl, chargé à la demande",
    },
    {
      changed: ["src/integrations/use-intl"],
      locale: I18N.SUPPORTED_LOCALE.PT_BR,
      original: INTEGRATION_SOURCE,
      value: "src/integrações/use-intl, carregado sob demanda",
    },
  ] as const)("fails the $locale translation that changed a path or a command", ({ changed, locale, original, value }) => {
    expect(messageProblems({ locale, original, value })).toStrictEqual(changed.map((code) => `changed the path or command ${code}`))
  })

  it("passes a translation whose paths and commands are ICU arguments", () => {
    expect(
      messageProblems({
        locale: I18N.SUPPORTED_LOCALE.IT_IT,
        original: "Every string lives in {messagesPath}, checked by {i18nCheckCommand}",
        value: "Ogni testo si trova in {messagesPath}, verificato da {i18nCheckCommand}",
      }),
    ).toStrictEqual([])
  })

  it("fails a translation that addresses the reader in another form than its locale uses", () => {
    expect(
      messageProblems({ locale: I18N.SUPPORTED_LOCALE.DE_DE, original: "Choose a theme", value: "Wählen Sie ein Farbschema" }),
    ).toStrictEqual(["uses “Sie” where de-DE addresses the reader as “du”"])
  })

  it("fails a French translation that puts an ordinary space where a no-break space belongs, inside a tag and a plural too", () => {
    expect(
      messageProblems({
        locale: I18N.SUPPORTED_LOCALE.FR_FR,
        original: "<strong>Note:</strong> {count, plural, one {# lesson left!} other {# lessons left!}} Open “{title}”.",
        value: "<strong>Remarque :</strong> {count, plural, one {# leçon restante !} other {# leçons restantes !}} Ouvrez « {title} ».",
      }),
    ).toStrictEqual([
      "puts U+0020 before “:” where fr-FR needs a no-break space, U+00A0",
      "puts U+0020 before “!” where fr-FR needs a no-break space, U+00A0",
      "puts another space than U+00A0 in “0 leçon”, where a no-break space keeps the number with the word after it",
      "puts another space than U+00A0 in “0 leçons”, where a no-break space keeps the number with the word after it",
    ])
  })

  it("fails a space before a percent sign that its locale writes without one, after a number argument and inside a plural too", () => {
    expect(
      messageProblems({
        locale: I18N.SUPPORTED_LOCALE.PL_PL,
        original: "{coverage, number}% coverage, {count, plural, one {# point} other {#% of the points}}",
        value: `{coverage, number} % pokrycia, {count, plural, one {#${NO_BREAK_SPACE}punkt} other {#${NO_BREAK_SPACE}% punktów}}`,
      }),
    ).toStrictEqual([
      "puts U+0020 before “%” where pl-PL writes it right after its number",
      "puts U+00A0 before “%” where pl-PL writes it right after its number",
    ])
  })

  it("fails an ordinary space before a percent sign that its locale keeps with its number through a no-break space", () => {
    const original = "Coverage of {coverage, number}%"

    expect(messageProblems({ locale: I18N.SUPPORTED_LOCALE.DE_DE, original, value: "Abdeckung von {coverage, number} %" })).toStrictEqual([
      "puts U+0020 before “%” where de-DE needs a no-break space, U+00A0",
    ])
    expect(
      messageProblems({ locale: I18N.SUPPORTED_LOCALE.DE_DE, original, value: `Abdeckung von {coverage, number}${NO_BREAK_SPACE}%` }),
    ).toStrictEqual([])
  })

  it("fails a message that writes a product name with an ordinary space, inside a tag and a plural too", () => {
    expect(
      messageProblems({
        locale: I18N.SUPPORTED_LOCALE.PL_PL,
        original: `Compare <link>SaaSy${NO_BREAK_SPACE}Land and Open${NO_BREAK_SPACE}SaaS</link> {count, select, one {with Better${NO_BREAK_SPACE}Auth} other {without it}}.`,
        value: `Porównaj <link>SaaSy Land i Open${NO_BREAK_SPACE}SaaS</link> {count, select, one {z Better Auth} other {bez niego}}.`,
      }),
    ).toStrictEqual([
      "puts U+0020 in “SaaSy Land”, where a no-break space, U+00A0, keeps the product name on one line",
      "puts U+0020 in “Better Auth”, where a no-break space, U+00A0, keeps the product name on one line",
    ])
  })

  it("fails a translation that joins a number to its word with an ordinary hyphen", () => {
    expect(
      messageProblems({
        locale: I18N.SUPPORTED_LOCALE.DE_DE,
        original: "One architecture call of {callMinutes, number} minutes included",
        value: "Ein {callMinutes, number}-minütiges Architekturgespräch inklusive",
      }),
    ).toStrictEqual([
      "joins “{callMinutes, number}-minütiges” with an ordinary hyphen, where a line can break after the number; reword it so the number stands before its word",
    ])
  })

  it("fails a translation that joins two abbreviations with an ordinary hyphen, inside a tag too", () => {
    expect(
      messageProblems({
        locale: I18N.SUPPORTED_LOCALE.ES_ES,
        original: "Buying for a company? Add your <strong>VAT ID</strong> at checkout.",
        value: "¿Compras para una empresa? Añade tu <strong>NIF-IVA</strong> al pagar.",
      }),
    ).toStrictEqual([
      "joins the abbreviations “NIF-IVA” with an ordinary hyphen, where a line can break inside the term; use its longer form",
    ])
  })

  it("fails Markdown backticks in a translation of plain text", () => {
    expect(
      messageProblems({
        locale: I18N.SUPPORTED_LOCALE.ES_ES,
        original: "Loaded on demand, not bundled",
        value: "Cargado bajo demanda, no `bundled`",
      }),
    ).toStrictEqual(["unexpected Markdown code"])
  })
})

describe("the translations of a message", () => {
  it("fails a translation that drops or renames an ICU argument or a tag", () => {
    expect(messageProblems({ locale: I18N.SUPPORTED_LOCALE.DE_DE, original: "Hello, {name}", value: "Hallo, {nom}" })).toStrictEqual([
      "changed ICU arguments or tags",
    ])
  })

  it("fails a longer message that a locale left in English, and only outside the default locale", () => {
    const original = "Read the guide before you start the course"

    expect(messageProblems({ locale: I18N.SUPPORTED_LOCALE.PL_PL, original, value: original })).toStrictEqual(["untranslated English text"])
    expect(messageProblems({ locale: I18N.DEFAULT_LOCALE, original, value: original })).toStrictEqual([])
    expect(messageProblems({ locale: I18N.SUPPORTED_LOCALE.PL_PL, original: "Open the docs", value: "Open the docs" })).toStrictEqual([])
  })

  it("names the parse error of a message that is not valid ICU", () => {
    expect(messageProblems({ locale: I18N.SUPPORTED_LOCALE.DE_DE, original: "Hello, {name}", value: "Hallo, {name" })).toStrictEqual([
      "EXPECT_ARGUMENT_CLOSING_BRACE",
    ])
  })

  it("fails instructions and markers that a machine translation left in the copy", () => {
    expect(
      messageProblems({
        locale: I18N.SUPPORTED_LOCALE.ES_ES,
        original: "Start here",
        value: "Here is the translation: Empieza aquí ZXQ1QXZ",
      }),
    ).toStrictEqual(["translation instructions in visible copy", "unresolved translation marker"])
  })
})

const messageFiles = (messages: Readonly<Record<string, Readonly<Record<string, unknown>>>>): string =>
  createContentDirectory(
    Object.fromEntries(
      I18N.SUPPORTED_LOCALES.map((locale) => [
        `messages/${locale}/common.json`,
        JSON.stringify(messages[locale] ?? { nav: { docs: "Docs" } }),
      ]),
    ),
  )

describe(checkMessageFormats, () => {
  it("prints that every message passed and leaves the exit code alone", () => {
    const output = captureProgramOutput()

    checkMessageFormats(messageFiles({}))

    expect(output.stdout()).toBe(`${CHECKS.PASSED.MESSAGE_FORMATS}\n`)
    expect(output.exitCode()).toBeUndefined()
  })

  it("prints each message problem with its locale, file and key, a key the default locale lacks included, and fails", () => {
    const output = captureProgramOutput()

    checkMessageFormats(messageFiles({ [I18N.SUPPORTED_LOCALE.DE_DE]: { extra: "{count}", nav: { docs: "Doku `docs`" } } }))

    expect(output.stderr()).toBe(
      "de-DE/common.json:extra: changed ICU arguments or tags\nde-DE/common.json:nav.docs: unexpected Markdown code\n",
    )
    expect(output.exitCode()).toBe(PROGRAMS.EXIT_CODE.FAILURE)
  })
})
