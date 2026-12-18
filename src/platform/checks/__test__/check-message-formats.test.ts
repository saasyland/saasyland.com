import { describe, expect, it } from "vite-plus/test"

import { messageFormatProblems, messageProblems } from "~/src/platform/checks/check-message-formats"

const NO_BREAK_SPACE = "\u00A0"
const TRANSLATIONS_CHECK = "Every string lives in messages/en-US, checked by bun run check:i18n"
const INTEGRATION_SOURCE = "src/integrations/use-intl, loaded on demand"

describe("check-message-formats", () => {
  it("finds no problem in any message of any locale", () => {
    expect(messageFormatProblems()).toEqual([])
  })

  it.each([
    {
      changed: ["messages/en-US"],
      locale: "de-DE",
      original: TRANSLATIONS_CHECK,
      value: "Jeder Text liegt in nachrichten/en-US, geprüft durch bun run check:i18n",
    },
    {
      changed: ["messages/en-US", "bun run check:i18n"],
      locale: "it-IT",
      original: TRANSLATIONS_CHECK,
      value: "Ogni testo si trova in messaggi/en-US, verificato da bun run controllo:i18n",
    },
    {
      changed: ["bun run check:i18n"],
      locale: "ja-JP",
      original: TRANSLATIONS_CHECK,
      value: "すべての文字列はmessages/en-USにあり、bun run チェックで検証されます",
    },
    {
      changed: ["src/integrations/use-intl"],
      locale: "fr-FR",
      original: INTEGRATION_SOURCE,
      value: "src/intégrations/use-intl, chargé à la demande",
    },
    {
      changed: ["src/integrations/use-intl"],
      locale: "pt-BR",
      original: INTEGRATION_SOURCE,
      value: "src/integrações/use-intl, carregado sob demanda",
    },
  ] as const)("fails the $locale translation that changed a path or a command", ({ changed, locale, original, value }) => {
    expect(messageProblems({ locale, original, value })).toEqual(changed.map((code) => `changed the path or command ${code}`))
  })

  it("passes a translation whose paths and commands are ICU arguments", () => {
    expect(
      messageProblems({
        locale: "it-IT",
        original: "Every string lives in {messagesPath}, checked by {i18nCheckCommand}",
        value: "Ogni testo si trova in {messagesPath}, verificato da {i18nCheckCommand}",
      }),
    ).toEqual([])
  })

  it("fails a translation that addresses the reader in another form than its locale uses", () => {
    expect(messageProblems({ locale: "de-DE", original: "Choose a theme", value: "Wählen Sie ein Farbschema" })).toEqual([
      "uses “Sie” where de-DE addresses the reader as “du”",
    ])
  })

  it("fails a French translation that puts an ordinary space where a no-break space belongs, inside a tag and a plural too", () => {
    expect(
      messageProblems({
        locale: "fr-FR",
        original: "<strong>Note:</strong> {count, plural, one {# lesson left!} other {# lessons left!}} Open “{title}”.",
        value: "<strong>Remarque :</strong> {count, plural, one {# leçon restante !} other {# leçons restantes !}} Ouvrez « {title} ».",
      }),
    ).toEqual([
      "puts U+0020 before “:” where fr-FR needs a no-break space, U+00A0",
      "puts U+0020 before “!” where fr-FR needs a no-break space, U+00A0",
      "puts another space than U+00A0 in “0 leçon”, where a no-break space keeps the number with the word after it",
      "puts another space than U+00A0 in “0 leçons”, where a no-break space keeps the number with the word after it",
    ])
  })

  it("fails a space before a percent sign that its locale writes without one, after a number argument and inside a plural too", () => {
    expect(
      messageProblems({
        locale: "pl-PL",
        original: "{coverage, number}% coverage, {count, plural, one {# point} other {#% of the points}}",
        value: `{coverage, number} % pokrycia, {count, plural, one {#${NO_BREAK_SPACE}punkt} other {#${NO_BREAK_SPACE}% punktów}}`,
      }),
    ).toEqual([
      "puts U+0020 before “%” where pl-PL writes it right after its number",
      "puts U+00A0 before “%” where pl-PL writes it right after its number",
    ])
  })

  it("fails an ordinary space before a percent sign that its locale keeps with its number through a no-break space", () => {
    const original = "Coverage of {coverage, number}%"

    expect(messageProblems({ locale: "de-DE", original, value: "Abdeckung von {coverage, number} %" })).toEqual([
      "puts U+0020 before “%” where de-DE needs a no-break space, U+00A0",
    ])
    expect(messageProblems({ locale: "de-DE", original, value: `Abdeckung von {coverage, number}${NO_BREAK_SPACE}%` })).toEqual([])
  })

  it("fails a message that writes a product name with an ordinary space, inside a tag and a plural too", () => {
    expect(
      messageProblems({
        locale: "pl-PL",
        original: `Compare <link>SaaSy${NO_BREAK_SPACE}Land and Open${NO_BREAK_SPACE}SaaS</link> {count, select, one {with Better${NO_BREAK_SPACE}Auth} other {without it}}.`,
        value: `Porównaj <link>SaaSy Land i Open${NO_BREAK_SPACE}SaaS</link> {count, select, one {z Better Auth} other {bez niego}}.`,
      }),
    ).toEqual([
      "puts U+0020 in “SaaSy Land”, where a no-break space, U+00A0, keeps the product name on one line",
      "puts U+0020 in “Better Auth”, where a no-break space, U+00A0, keeps the product name on one line",
    ])
  })

  it("fails a translation that joins a number to its word with an ordinary hyphen", () => {
    expect(
      messageProblems({
        locale: "de-DE",
        original: "One architecture call of {callMinutes, number} minutes included",
        value: "Ein {callMinutes, number}-minütiges Architekturgespräch inklusive",
      }),
    ).toEqual([
      "joins “{callMinutes, number}-minütiges” with an ordinary hyphen, where a line can break after the number; reword it so the number stands before its word",
    ])
  })

  it("fails a translation that joins two abbreviations with an ordinary hyphen, inside a tag too", () => {
    expect(
      messageProblems({
        locale: "es-ES",
        original: "Buying for a company? Add your <strong>VAT ID</strong> at checkout.",
        value: "¿Compras para una empresa? Añade tu <strong>NIF-IVA</strong> al pagar.",
      }),
    ).toEqual(["joins the abbreviations “NIF-IVA” with an ordinary hyphen, where a line can break inside the term; use its longer form"])
  })

  it("fails Markdown backticks in a translation of plain text", () => {
    expect(
      messageProblems({ locale: "es-ES", original: "Loaded on demand, not bundled", value: "Cargado bajo demanda, no `bundled`" }),
    ).toEqual(["unexpected Markdown code"])
  })
})
