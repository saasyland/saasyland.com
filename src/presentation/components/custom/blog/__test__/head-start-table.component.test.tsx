import { render, screen, within } from "@testing-library/react"
import { IntlProvider, createTranslator } from "use-intl"
import { describe, expect, it } from "vite-plus/test"

import { getTestMessages, matchedText } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { HEAD_START } from "~/src/modules/_core/constants/head-start"
import { REPOSITORY_FACTS } from "~/src/modules/_core/constants/repository-facts"

import { present } from "~/src/lib/testing/lib/present"

import { HeadStartTable } from "~/src/presentation/components/custom/blog/head-start-table"

import blogMessages from "~/messages/en-US/pages.blog.json"

const t = createTranslator({ locale: I18N.SUPPORTED_LOCALE.EN_US, messages: blogMessages, namespace: "headStart" })

describe(HeadStartTable, () => {
  it("prints every row of the head start with its layers and hours, then the totals", () => {
    render(
      <IntlProvider
        locale={I18N.SUPPORTED_LOCALE.EN_US}
        messages={getTestMessages(I18N.SUPPORTED_LOCALE.EN_US)}
        timeZone={I18N.DEFAULT_TIMEZONE}
      >
        <HeadStartTable />
      </IntlProvider>,
    )

    const rows = screen.getAllByRole("row")

    expect(rows).toHaveLength(HEAD_START.ROWS.length + 2)
    expect(within(present(rows[0])).getByText(blogMessages.headStart.columns.work)).toBeVisible()

    for (const [index, { high, id, layers, low }] of HEAD_START.ROWS.entries()) {
      const row = within(present(rows[index + 1]))
      const work = matchedText(t(`rows.${id}`, { coverageThreshold: REPOSITORY_FACTS.coverageThreshold }))

      expect(row.getByText(work)).toBeVisible()

      for (const layer of layers) {
        expect(row.getByText(layer)).toBeVisible()
      }

      expect(row.getByText(`${low} to ${high}`)).toBeVisible()
    }

    const total = within(present(rows.at(-1)))

    expect(total.getByText(`${REPOSITORY_FACTS.headStartLowHours} to ${REPOSITORY_FACTS.headStartHighHours}`)).toBeVisible()
  })
})
