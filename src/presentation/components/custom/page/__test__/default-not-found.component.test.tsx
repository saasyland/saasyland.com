import { screen } from "@testing-library/react"
import { IntlProvider } from "use-intl/react"
import { describe, expect, it } from "vite-plus/test"

import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { renderWithRouter } from "~/src/lib/testing/render/render"

import { DefaultNotFound } from "~/src/presentation/components/custom/page/default-not-found"

import { ctaVariants } from "~/src/presentation/styles/classes/cta"

import commonMessages from "~/messages/pl-PL/common.json"
import notFoundMessages from "~/messages/pl-PL/errors.not-found.json"

describe(DefaultNotFound, () => {
  it("titles the page, explains it and offers the way home as the primary call to action, in the visitor's locale", () => {
    renderWithRouter({
      ui: (
        <IntlProvider locale={I18N.SUPPORTED_LOCALE.PL_PL} messages={getTestMessages(I18N.SUPPORTED_LOCALE.PL_PL)}>
          <DefaultNotFound />
        </IntlProvider>
      ),
    })

    expect(screen.getByRole("heading", { level: 1, name: notFoundMessages.title })).toHaveClass("text-headline-peak")
    expect(screen.getByText(notFoundMessages.metadata.description)).toBeVisible()

    const home = screen.getByRole("link", { name: commonMessages.backHome })

    expect(home).toHaveAttribute("href", "/")
    expect(home).toHaveClass(ctaVariants({ variant: "primary" }))
  })
})
