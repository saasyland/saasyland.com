import type { JSX } from "react"

import { IntlProvider } from "use-intl"
import { expect } from "vite-plus/test"

import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { busyMarkup, markupOf } from "~/src/lib/testing/lib/skeleton"
import { createTestRouter, renderWithRouter } from "~/src/lib/testing/render/render"

import { MarketingPending } from "~/src/presentation/components/custom/page/marketing-pending"

import { routeTree } from "~/src/routeTree.gen"

export const renderMarketingPending = (path: string) =>
  renderWithRouter({
    router: createTestRouter({ path, routeTree }),
    ui: (
      <IntlProvider
        locale={I18N.SUPPORTED_LOCALE.EN_US}
        messages={getTestMessages(I18N.SUPPORTED_LOCALE.EN_US)}
        timeZone={I18N.DEFAULT_TIMEZONE}
      >
        <MarketingPending />
      </IntlProvider>
    ),
  })

export const expectMarketingSkeleton = ({ Page, path }: { readonly Page: () => JSX.Element; readonly path: string }): void => {
  const page = markupOf(<Page />)
  const { container } = renderMarketingPending(path)

  expect(container.querySelectorAll('[aria-busy="true"]')).toHaveLength(1)
  expect(busyMarkup(container)).toBe(page)
}
