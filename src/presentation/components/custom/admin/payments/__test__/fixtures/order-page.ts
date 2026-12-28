import { vi } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"

import type { Order } from "~/src/modules/order/order.types"
import { getOrderQuery } from "~/src/modules/order/use-cases/get-order"
import { orderPolarQuery } from "~/src/modules/order/use-cases/get-order-polar"

import { renderPage } from "~/src/lib/testing/render/page"

import {
  adminNoDisputes,
  adminOrderDetail,
  adminPolarOrder,
} from "~/src/presentation/components/custom/admin/payments/__test__/fixtures/orders"

import { ROUTES } from "~/src/routes"

export const renderOrder = async ({
  order = adminOrderDetail(),
  polar = adminPolarOrder(),
}: {
  readonly order?: Order["detail"]["order"]
  readonly polar?: Order["polarDetail"]["polar"]
} = {}) => {
  const page = await renderPage({
    account: { role: AUTH.ROLE.ADMIN },
    path: `${ROUTES.ADMIN.ORDERS.INDEX}/${order.id}`,

    seed: (queryClient) => {
      queryClient.setQueryData(getOrderQuery({ orderId: order.id }).queryKey, {
        order,
        polarUrl: `https://sandbox.polar.sh/dashboard/saasyland/sales/${order.id}`,
      })
      queryClient.setQueryData(orderPolarQuery({ orderId: order.id }).queryKey, { disputes: adminNoDisputes, polar })
    },
  })
  const invalidateQueries = vi.spyOn(page.queryClient, "invalidateQueries").mockResolvedValue()

  return { ...page, invalidateQueries }
}
