import compile from "@eloqnt/icu-minify/compile"
import {
  type MessageFormatElement,
  type SelectElement,
  isLiteralElement,
  isSelectElement,
  isTagElement,
} from "@formatjs/icu-messageformat-parser"
import { type Messages, createTranslator } from "use-intl"
import { describe, expect, it } from "vite-plus/test"

import { AFFONSO } from "~/src/integrations/affonso/affonso.constants"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import {
  STATUS_VARIANTS,
  childrenOf,
  optionNames,
  readMessages,
  selectsOn,
} from "~/src/modules/_core/constants/__test__/fixtures/status-messages"
import { CLI } from "~/src/modules/_core/constants/cli"
import { FEATURE } from "~/src/modules/_core/constants/feature"
import { REPOSITORY_FACTS } from "~/src/modules/_core/constants/repository-facts"
import type { Testing } from "~/src/modules/_core/types/testing"

import { codeUnitOrder } from "~/src/lib/collections/sort-order"
import { present } from "~/src/lib/testing/lib/present"

import { CONTACT_EMAIL } from "~/src/presentation/branding"

const GENERATION_ARGUMENT = "generation"
const MESSAGE_KEY = "message"
const ARRIVING_AFFILIATE_PROGRAM_VALUES = {
  email: CONTACT_EMAIL,
  portal: new URL(AFFONSO.PORTAL_URL).host,
  program: FEATURE.STATUS.ARRIVING,
}

const GENERATION_MESSAGES = [
  "components.custom.pricing.json:tiers.core.tagline",
  "pages.blog.json:post.cta.body",
  "pages.landing.json:cli.generates",
  "pages.landing.json:cli.lead",
  "pages.landing.json:cli.reuse.body",
  "pages.landing.json:faq.items.q1.answer",
  "pages.landing.json:gate.assurance",
  "pages.landing.json:hero.description",
  "pages.landing.json:line.stations.edge.body",
  "pages.legal.affiliates.json:sections.join.body",
]

const OPTION_STATUS_MESSAGES = new Set(["pages.landing.json:cli.coming"])

const ARRIVING_WORDING: Record<I18n["locale"], RegExp> = {
  [I18N.SUPPORTED_LOCALE.DE_DE]: /späteren Versionen?|Projektgenerierung|Generierung verfügbar/iu,
  [I18N.SUPPORTED_LOCALE.EN_US]: /later releases?|project generation|generation (?:ships|arrives)/iu,
  [I18N.SUPPORTED_LOCALE.ES_ES]: /versi(?:ón|ones) posterior(?:es)?|generación de proyectos|llegue la generación/iu,
  [I18N.SUPPORTED_LOCALE.FR_FR]: /versions? ultérieures?|génération de projets|génération disponible|générer des projets/iu,
  [I18N.SUPPORTED_LOCALE.IT_IT]: /versioni? successiv[ae]|generazione dei progetti|arriverà la generazione/iu,
  [I18N.SUPPORTED_LOCALE.JA_JP]: /今後のリリース|プロジェクト生成|生成機能の提供後/u,
  [I18N.SUPPORTED_LOCALE.PL_PL]: /kolejnych wyda(?:ń|niach)|generowani(?:e|em|a) projektów|generowanie będzie gotowe/iu,
  [I18N.SUPPORTED_LOCALE.PT_BR]: /vers(?:ão|ões) futuras?|próximas versões|geração de projetos|geração chegar/iu,
  [I18N.SUPPORTED_LOCALE.UK_UA]:
    /наступних випуск(?:ів|ах)|генераці(?:я|єю|ї) проєктів|генеруванн(?:я|ям) проєктів|генерація стане доступною/iu,
}

const isGenerationSelect = (node: MessageFormatElement): node is SelectElement =>
  isSelectElement(node) && node.value === GENERATION_ARGUMENT

const generationSelects = (nodes: readonly MessageFormatElement[]): SelectElement[] => selectsOn({ names: [GENERATION_ARGUMENT], nodes })

const nodeText = ({
  node,
  textOf,
}: {
  readonly node: MessageFormatElement
  readonly textOf: (nodes: MessageFormatElement[]) => string
}): string => {
  if (isLiteralElement(node)) {
    return node.value
  }

  return childrenOf(node)
    .map((children) => textOf(children))
    .join(" ")
}

const textOutsideGeneration = (nodes: MessageFormatElement[]): string =>
  nodes
    .filter((node) => !isGenerationSelect(node))
    .map((node) => nodeText({ node, textOf: textOutsideGeneration }))
    .join(" ")

const literalText = (nodes: MessageFormatElement[]): string => nodes.map((node) => nodeText({ node, textOf: literalText })).join(" ")

const tagNames = (nodes: MessageFormatElement[]): string[] =>
  nodes.flatMap((node) => [...(isTagElement(node) ? [node.value] : []), ...childrenOf(node).flatMap((children) => tagNames(children))])

const render = ({
  generation,
  locale,
  message,
}: {
  readonly generation: string
  readonly locale: I18n["locale"]
  readonly message: Testing["message"]
}): string =>
  createTranslator<Messages>({ locale, messages: { [MESSAGE_KEY]: compile(message.value) } }).markup(MESSAGE_KEY, {
    ...REPOSITORY_FACTS,
    ...CLI.GENERATION_VALUES,
    ...ARRIVING_AFFILIATE_PROGRAM_VALUES,
    billing: CLI.BILLING_GENERATION,
    ...Object.fromEntries(tagNames(message.nodes).map((tag) => [tag, (chunks: string) => chunks])),
    generation,
  })

const MESSAGES = Object.fromEntries(I18N.SUPPORTED_LOCALES.map((locale) => [locale, readMessages(locale)]))

const generationMessages = (locale: I18n["locale"]): Testing["message"][] =>
  (MESSAGES[locale] ?? []).filter((message) => generationSelects(message.nodes).length > 0)

describe("project generation status in the copy", () => {
  it("lists the same messages under the generation status in every locale", () => {
    for (const locale of I18N.SUPPORTED_LOCALES) {
      expect(
        generationMessages(locale)
          .map(({ id }) => id)
          .toSorted(codeUnitOrder),
      ).toStrictEqual(GENERATION_MESSAGES)
    }
  })

  it("gives every generation select an available variant and an arriving one", () => {
    for (const locale of I18N.SUPPORTED_LOCALES) {
      for (const message of generationMessages(locale)) {
        for (const select of generationSelects(message.nodes)) {
          expect(optionNames(select), `${locale} ${message.id}`).toStrictEqual(STATUS_VARIANTS)
        }
      }
    }
  })

  it("renders both variants in every locale, and names the init command only where English does", () => {
    const english = new Map(
      generationMessages(I18N.DEFAULT_LOCALE).map((message) => [
        message.id,
        render({ generation: FEATURE.STATUS.AVAILABLE, locale: I18N.DEFAULT_LOCALE, message }).includes(CLI.LINE.INIT.command),
      ]),
    )
    for (const locale of I18N.SUPPORTED_LOCALES) {
      for (const message of generationMessages(locale)) {
        const available = render({ generation: FEATURE.STATUS.AVAILABLE, locale, message })
        const arriving = render({ generation: FEATURE.STATUS.ARRIVING, locale, message })

        expect(available, `${locale} ${message.id}`).not.toBe(arriving)
        expect(`${available}${arriving}`, `${locale} ${message.id}`).not.toMatch(/[{}]/u)
        expect(available.includes(CLI.LINE.INIT.command), `${locale} ${message.id}`).toBe(english.get(message.id))
        expect(arriving, `${locale} ${message.id}`).not.toContain(CLI.LINE.INIT.command)
      }
    }
  })

  it("keeps the wording that generation is arriving inside the generation select, out of its available variant", () => {
    const outside = I18N.SUPPORTED_LOCALES.flatMap((locale) =>
      present(MESSAGES[locale])
        .filter(({ id }) => !OPTION_STATUS_MESSAGES.has(id))
        .filter(({ nodes }) => ARRIVING_WORDING[locale].test(textOutsideGeneration(nodes)))
        .map(({ id }) => `${locale} ${id}`),
    )
    const available = I18N.SUPPORTED_LOCALES.flatMap((locale) =>
      generationMessages(locale)
        .filter(({ nodes }) =>
          generationSelects(nodes).some((select) =>
            ARRIVING_WORDING[locale].test(literalText(present(select.options[FEATURE.STATUS.AVAILABLE]).value)),
          ),
        )
        .map(({ id }) => `${locale} ${id}`),
    )

    expect(outside).toStrictEqual([])
    expect(available).toStrictEqual([])
  })
})
