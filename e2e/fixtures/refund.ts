import type { APIRequestContext, Locator, Page } from "@playwright/test"

import { LICENSE } from "~/src/modules/license/license.constants"
import type { Order } from "~/src/modules/order/order.types"

import type { E2e } from "~/e2e/e2e.types"
import { signInAsAdmin } from "~/e2e/fixtures/auth"
import { signUpBuyer } from "~/e2e/fixtures/buyer"
import { buyLicense } from "~/e2e/fixtures/license"
import { SERVER_FUNCTION_PATH, builtServerFunction } from "~/e2e/fixtures/server-functions"
import type { BasePage } from "~/e2e/pages/base-page"
import ordersMessages from "~/messages/en-US/pages.admin.orders.json" with { type: "json" }
import { ROUTES } from "~/src/routes"

const { refund } = ordersMessages.detail

export const refundFunctionPath = async (): Promise<string> => {
  const { id } = await builtServerFunction("refundOrder")

  return `${SERVER_FUNCTION_PATH}${id}`
}

export const openRefundDialog = async ({
  appPage,
  origin,
  page,
  request,
}: {
  readonly appPage: BasePage
  readonly origin: string
  readonly page: Page
  readonly request: APIRequestContext
}): Promise<Pick<E2e["buyer"], "userId"> & { readonly dialog: Locator; readonly orderId: Order["select"]["id"] }> => {
  const { userId } = await signUpBuyer(origin)
  const { orderId } = await buyLicense({ purchase: { tier: LICENSE.TIER.CORE, userId }, request })

  await signInAsAdmin(page)
  await appPage.open(`${ROUTES.ADMIN.ORDERS.INDEX}/${orderId}`)
  await page.getByRole("button", { exact: true, name: refund.open }).click()

  return { dialog: page.getByRole("dialog", { name: refund.title }), orderId, userId }
}
