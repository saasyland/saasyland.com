import type { models } from "@polar-sh/sdk/2026-10"
import { getRequest } from "@tanstack/react-start/server"
import { vi } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { HTTP } from "~/src/modules/_core/constants/http"
import { TESTING } from "~/src/modules/_core/constants/testing"
import type { Testing } from "~/src/modules/_core/types/testing"
import type { License } from "~/src/modules/license/license.types"
import { startCheckoutMutation } from "~/src/modules/license/use-cases/start-checkout"

import { present } from "~/src/lib/testing/lib/present"
import { executeMutation } from "~/src/lib/testing/lib/query"
import { polarCheckouts } from "~/src/lib/testing/mocks/polar-checkouts"

export const RETURN_PATH = "/pl-PL/app/license?tier=complete"

export const actAs = ({
  buyer: { headers },
  cookie,
  country = "US",
}: Testing["browserState"] & { readonly buyer: Testing["checkoutBuyer"] }): void => {
  const requestHeaders = new Headers(headers)
  requestHeaders.set(HTTP.HEADER.COUNTRY, country)
  if (cookie) {
    requestHeaders.set("cookie", `${requestHeaders.get("cookie") ?? ""}; ${cookie}`)
  }

  vi.mocked(getRequest).mockReturnValue(
    new Request(`${TESTING.APP_URL}/_serverFn/license`, { headers: requestHeaders, method: HTTP.METHOD.POST }),
  )
}

export const startCheckout = async ({
  buyer,
  locale = I18N.SUPPORTED_LOCALE.EN_US,
  redirect,
  tier,
  ...browser
}: Testing["browserState"] & {
  readonly buyer: Testing["checkoutBuyer"]
  readonly locale?: I18n["locale"]
  readonly redirect?: string
  readonly tier: License["select"]["tier"]
}): Promise<models.Checkout> => {
  actAs({ ...browser, buyer })

  const started = await executeMutation({ options: startCheckoutMutation, variables: { locale, redirect, returnPath: RETURN_PATH, tier } })

  const checkout = polarCheckouts().find(({ id, url }) => id === started.checkoutId && url === started.url)

  return present(checkout)
}
