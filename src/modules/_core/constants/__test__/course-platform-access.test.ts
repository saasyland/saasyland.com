import compile from "@eloqnt/icu-minify/compile"
import { type Messages, createTranslator } from "use-intl"
import { describe, expect, it } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { STATUS_VARIANTS, optionNames, readMessages, selectsOn } from "~/src/modules/_core/constants/__test__/fixtures/status-messages"
import { CLI } from "~/src/modules/_core/constants/cli"
import { COURSE_PLATFORMS } from "~/src/modules/_core/constants/course-platforms"
import { FEATURE } from "~/src/modules/_core/constants/feature"
import { PRICING } from "~/src/modules/_core/constants/pricing"
import { REPOSITORY_FACTS } from "~/src/modules/_core/constants/repository-facts"
import type { Feature } from "~/src/modules/_core/types/feature"
import type { Testing } from "~/src/modules/_core/types/testing"

import { codeUnitOrder } from "~/src/lib/collections/sort-order"

const ACCESS_ARGUMENTS = ["angularprojectsAccess", "reactprojectsAccess"]
const MESSAGE_KEY = "message"

const ACCESS_MESSAGES = ["pages.landing.json:faq.items.q6.answer"]

const accessMessages = (locale: I18n["locale"]): Testing["message"][] =>
  readMessages(locale).filter(({ nodes }) => selectsOn({ names: ACCESS_ARGUMENTS, nodes }).length > 0)

const render = ({
  access,
  locale,
  message,
}: {
  readonly access: Feature["status"]
  readonly locale: I18n["locale"]
  readonly message: Testing["message"]
}): string =>
  createTranslator<Messages>({ locale, messages: { [MESSAGE_KEY]: compile(message.value) } })(MESSAGE_KEY, {
    ...REPOSITORY_FACTS,
    ...CLI.GENERATION_VALUES,
    ...COURSE_PLATFORMS,
    ...PRICING.TIER_SUPPORT_VALUES,
    angularprojectsAccess: access,
    reactprojectsAccess: access,
  })

describe("course platform access in the copy", () => {
  it("lists the same messages under the platforms' access status in every locale", () => {
    for (const locale of I18N.SUPPORTED_LOCALES) {
      expect(
        accessMessages(locale)
          .map(({ id }) => id)
          .toSorted(codeUnitOrder),
        locale,
      ).toStrictEqual(ACCESS_MESSAGES)
    }
  })

  it("gives every access select an available variant and an arriving one, for both platforms", () => {
    for (const locale of I18N.SUPPORTED_LOCALES) {
      for (const message of accessMessages(locale)) {
        const selects = selectsOn({ names: ACCESS_ARGUMENTS, nodes: message.nodes })

        expect(selects.map(({ value }) => value).toSorted(codeUnitOrder), `${locale} ${message.id}`).toStrictEqual(ACCESS_ARGUMENTS)

        for (const select of selects) {
          expect(optionNames(select), `${locale} ${message.id}`).toStrictEqual(STATUS_VARIANTS)
        }
      }
    }
  })

  it("renders both variants in every locale and names both platforms by their hosts", () => {
    for (const locale of I18N.SUPPORTED_LOCALES) {
      for (const message of accessMessages(locale)) {
        const available = render({ access: FEATURE.STATUS.AVAILABLE, locale, message })
        const arriving = render({ access: FEATURE.STATUS.ARRIVING, locale, message })

        expect(available, `${locale} ${message.id}`).not.toBe(arriving)
        expect(`${available}${arriving}`, `${locale} ${message.id}`).not.toMatch(/[{}]/u)
        expect(arriving, `${locale} ${message.id}`).toContain(COURSE_PLATFORMS.reactprojects)
        expect(arriving, `${locale} ${message.id}`).toContain(COURSE_PLATFORMS.angularprojects)
      }
    }
  })
})
