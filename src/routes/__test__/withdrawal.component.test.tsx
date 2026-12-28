import { screen, within } from "@testing-library/react"
import { describe, expect, it } from "vite-plus/test"

import { matchableText, testTranslator } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { REFUND_TERMS } from "~/src/modules/_core/constants/refund-terms"

import { buildTitle } from "~/src/lib/seo/seo"
import { present } from "~/src/lib/testing/lib/present"
import { renderPage } from "~/src/lib/testing/render/page"

import messages from "~/messages/en-US/pages.withdrawal.json"
import { ROUTES } from "~/src/routes"

describe("the withdrawal page", () => {
  it("explains when the right applies and offers the online withdrawal statement, signed out", async () => {
    await renderPage({ path: ROUTES.WITHDRAWAL })

    expect(screen.getByRole("heading", { level: 1, name: messages.title })).toBeVisible()

    const refunds = within(screen.getByRole("main")).getByRole("link", { name: "Refund Policy" })

    expect(refunds).toHaveAttribute("href", ROUTES.REFUNDS)
    expect(refunds.closest("p")).toHaveTextContent(
      matchableText({ message: messages.rights, values: { days: REFUND_TERMS.WITHDRAWAL_DAYS, refunds: (chunks) => chunks } }),
    )
    expect(screen.getByRole("link", { name: "licence page" })).toHaveAttribute("href", ROUTES.APP.LICENSE)

    const statement = present(screen.getByRole("heading", { level: 2, name: messages.form.title }).closest<HTMLElement>("[data-slot=card]"))

    expect(within(statement).getByRole("button", { name: messages.form.confirm })).toBeVisible()
  })

  it.each(I18N.SUPPORTED_LOCALES)("renders completely in %s, with its title in the document head", async (locale) => {
    await renderPage({ locale, path: ROUTES.WITHDRAWAL })

    const t = testTranslator({ locale, namespace: NAMESPACES.PAGES.WITHDRAWAL })

    expect(document.title).toBe(buildTitle({ locale, title: t("metadata.title") }))
    expect(within(screen.getByRole("main")).getAllByRole("textbox")).toHaveLength(3)
  })
})
