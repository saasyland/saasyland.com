import { screen } from "@testing-library/react"
import { IntlProvider } from "use-intl/react"
import { expect, it } from "vite-plus/test"

import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"

import { renderWithRouter } from "~/src/lib/testing/lib/render"

import { ctaVariants } from "~/src/presentation/components/custom/navigation/cta-link"
import { DefaultNotFound } from "~/src/presentation/components/custom/page/default-not-found"

import commonMessages from "~/messages/pl-PL/common.json"
import notFoundMessages from "~/messages/pl-PL/errors.not-found.json"

it("titles the page, explains it and offers the way home as the primary call to action, in the visitor's locale", () => {
  renderWithRouter({
    ui: (
      <IntlProvider locale="pl-PL" messages={getTestMessages("pl-PL")}>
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
